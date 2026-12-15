import crypto from "crypto";
import os from "os";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import AdminSession from "../models/AdminSession.js";
import Email from "../models/Email.js";
import ApiKey from "../models/ApiKey.js";
import AppCredential from "../models/AppCredential.js";
import EmailTemplate from "../models/EmailTemplate.js";
import SystemLog from "../models/SystemLog.js";
import SupportTicket from "../models/SupportTicket.js";
import Incident from "../models/Incident.js";
import { redisDel, redisGet, redisPing, redisSet, redisStatus } from "../utils/redis.js";
import { sendEmail } from "../utils/email.util.js";
import { writeSystemLog } from "../utils/systemLog.js";
import { bumpSupportTicketCacheVersion } from "../utils/supportTicketCache.js";
import { escapeHtml } from "../utils/escapeHtml.js";
import { notifyAdministrators } from "../utils/notifications.js";
import {
  CONSOLE_ABSOLUTE_MS,
  CONSOLE_IDLE_MS,
  CONSOLE_OTP_TTL_MS,
  CONSOLE_ROLES,
  consoleCookieOptions,
  hashToken,
  isConsoleUser,
} from "../middleware/adminAuth.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function pagination(query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

function dateRange(query) {
  const range = {};
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  if (from && !Number.isNaN(from.getTime())) range.$gte = from;
  if (to && !Number.isNaN(to.getTime())) {
    to.setHours(23, 59, 59, 999);
    range.$lte = to;
  }
  return Object.keys(range).length ? range : null;
}

function formatConsoleUser(user) {
  if (!user) return null;
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    adminAccess: user.adminAccess,
    isVerified: user.isVerified,
    lastLoginAt: user.lastLoginAt || null,
    lastLoginIp: user.lastLoginIp || "",
    createdAt: user.createdAt,
  };
}

function otpKey(userId) {
  return `console:otp:${userId}`;
}

function maskEmail(email = "") {
  const [name, domain] = String(email).split("@");
  if (!domain) return "";
  return `${name.slice(0, 2)}***@${domain}`;
}

async function sendConsoleOtpEmail(user, otp) {
  const minutes = Math.round(CONSOLE_OTP_TTL_MS / 60000);
  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;padding:24px;color:#111;">
      <div style="max-width:560px;margin:auto;background:#ffffff;border:1px solid #eaeaea;border-radius:10px;overflow:hidden">
        <div style="background:#0a0a0a;color:#ffffff;padding:16px 20px;font-weight:600">SMTPLite Admin Console</div>
        <div style="padding:22px 20px;line-height:1.6">
          <p>Hello ${escapeHtml(user.name || user.email)},</p>
          <p>Use this one-time code to open the administrative console. It expires in ${minutes} minutes.</p>
          <div style="margin:20px 0;padding:16px;background:#f4f4f5;border:1px solid #e4e4e7;border-radius:8px;text-align:center;font-family:ui-monospace,monospace;font-size:28px;font-weight:700;letter-spacing:8px;color:#0a0a0a;">
            ${otp}
          </div>
          <p style="font-size:13px;color:#525252">If you did not request this code, someone may have your password. Rotate it immediately.</p>
        </div>
      </div>
    </div>
  `;

  return sendEmail(
    {
      to: user.email,
      subject: "Your SMTPLite console verification code",
      html,
      type: "console-otp",
      meta: { userId: String(user._id) },
      from: process.env.SMTPLITE_RELAY_USER || undefined,
    },
    { waitForStatus: false }
  );
}

export const requestConsoleOtp = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!EMAIL_PATTERN.test(email) || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    const user = await User.findOne({ email }).select("+password");
    const validPassword =
      user && user.password ? await bcrypt.compare(password, user.password).catch(() => false) : false;

    // Never reveal whether the account exists or has console access.
    const generic = {
      success: true,
      message: "If this account has administrative access, a one-time code has been sent.",
      expiresInSeconds: Math.round(CONSOLE_OTP_TTL_MS / 1000),
      maskedEmail: maskEmail(email),
    };

    if (!user || !validPassword || !user.isVerified || !isConsoleUser(user)) {
      await writeSystemLog({
        level: "warn",
        category: "security",
        message: "Console OTP request rejected",
        userEmail: email,
        ip: req.ip,
        userAgent: req.headers["user-agent"] || "",
        requestId: req.requestId,
      });
      return res.status(200).json(generic);
    }

    const cooldownKey = `console:otp:cooldown:${user._id}`;
    if (await redisGet(cooldownKey)) {
      // Same shape and status as the success path so account existence is not
      // observable from the response.
      return res.status(200).json(generic);
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
    await redisSet(
      otpKey(user._id),
      JSON.stringify({
        hash: otpHash,
        attempts: 0,
        expiresAt: Date.now() + CONSOLE_OTP_TTL_MS,
      }),
      CONSOLE_OTP_TTL_MS
    );
    await redisSet(cooldownKey, "1", 60 * 1000);
    await sendConsoleOtpEmail(user, otp);

    await writeSystemLog({
      level: "info",
      category: "security",
      message: "Console OTP issued",
      userId: String(user._id),
      userEmail: user.email,
      ip: req.ip,
      userAgent: req.headers["user-agent"] || "",
      requestId: req.requestId,
    });

    return res.status(200).json({ ...generic, maskedEmail: maskEmail(user.email) });
  } catch (err) {
    await writeSystemLog({
      level: "error",
      category: "error",
      message: `Console OTP request failed: ${err.message}`,
      stack: err.stack || "",
      requestId: req.requestId,
    });
    return res.status(500).json({ success: false, message: "Unable to start console login" });
  }
};

export const verifyConsoleOtp = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const otp = String(req.body?.otp || "").trim();

    if (!EMAIL_PATTERN.test(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, message: "Enter a valid 6-digit code" });
    }

    const user = await User.findOne({ email });
    if (!user || !user.isVerified || !isConsoleUser(user)) {
      return res.status(401).json({ success: false, message: "Invalid console credentials" });
    }

    const raw = await redisGet(otpKey(user._id));
    if (!raw) {
      return res.status(401).json({ success: false, message: "Code expired or not requested" });
    }

    let state;
    try {
      state = JSON.parse(raw);
    } catch {
      await redisDel(otpKey(user._id));
      return res.status(401).json({ success: false, message: "Code expired or not requested" });
    }

    if (Date.now() > Number(state.expiresAt || 0)) {
      await redisDel(otpKey(user._id));
      return res.status(401).json({ success: false, message: "Code expired" });
    }

    if (Number(state.attempts || 0) >= 5) {
      await redisDel(otpKey(user._id));
      return res.status(429).json({ success: false, message: "Too many invalid attempts. Request a new code." });
    }

    const incoming = Buffer.from(crypto.createHash("sha256").update(otp).digest("hex"), "hex");
    const expected = Buffer.from(String(state.hash || ""), "hex");
    const valid = incoming.length === expected.length && crypto.timingSafeEqual(incoming, expected);

    if (!valid) {
      state.attempts = Number(state.attempts || 0) + 1;
      const remaining = Math.max(5 - state.attempts, 0);
      await redisSet(
        otpKey(user._id),
        JSON.stringify(state),
        Math.max(Number(state.expiresAt) - Date.now(), 1000)
      );
      return res.status(400).json({
        success: false,
        message: remaining ? `Invalid code. ${remaining} attempt(s) remaining.` : "Too many invalid attempts",
      });
    }

    await redisDel(otpKey(user._id));
    await AdminSession.updateMany(
      { user: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    const rawToken = crypto.randomBytes(32).toString("hex");
    const session = await AdminSession.create({
      user: user._id,
      tokenHash: hashToken(rawToken),
      role: user.role,
      ip: req.ip,
      userAgent: req.headers["user-agent"] || "",
      lastSeenAt: new Date(),
      expiresAt: new Date(Date.now() + CONSOLE_IDLE_MS),
      absoluteExpiresAt: new Date(Date.now() + CONSOLE_ABSOLUTE_MS),
    });

    res.cookie("console_token", rawToken, consoleCookieOptions(req));
    await writeSystemLog({
      level: "info",
      category: "security",
      message: "Console session opened",
      userId: String(user._id),
      userEmail: user.email,
      ip: req.ip,
      userAgent: req.headers["user-agent"] || "",
      requestId: req.requestId,
      meta: { sessionId: String(session._id), role: user.role },
    });

    return res.status(200).json({
      success: true,
      token: rawToken,
      expiresAt: session.expiresAt,
      absoluteExpiresAt: session.absoluteExpiresAt,
      user: formatConsoleUser(user),
    });
  } catch (err) {
    await writeSystemLog({
      level: "error",
      category: "error",
      message: `Console OTP verification failed: ${err.message}`,
      stack: err.stack || "",
      requestId: req.requestId,
    });
    return res.status(500).json({ success: false, message: "Unable to verify console login" });
  }
};

export const getConsoleSession = async (req, res) => {
  return res.json({
    success: true,
    user: formatConsoleUser(req.consoleUser),
    expiresAt: req.consoleSession.expiresAt,
    absoluteExpiresAt: req.consoleSession.absoluteExpiresAt,
  });
};

export const heartbeatConsoleSession = async (req, res) => {
  return res.json({
    success: true,
    expiresAt: req.consoleSession.expiresAt,
    absoluteExpiresAt: req.consoleSession.absoluteExpiresAt,
  });
};

export const logoutConsoleSession = async (req, res) => {
  try {
    if (req.consoleSession) {
      req.consoleSession.revokedAt = new Date();
      await req.consoleSession.save();
    }
    res.clearCookie("console_token", { ...consoleCookieOptions(req), maxAge: undefined });
    await writeSystemLog({
      level: "info",
      category: "security",
      message: "Console session closed",
      userId: req.consoleUser ? String(req.consoleUser._id) : "",
      userEmail: req.consoleUser?.email || "",
      requestId: req.requestId,
    });
    return res.json({ success: true, message: "Console session closed" });
  } catch {
    return res.json({ success: true, message: "Console session closed" });
  }
};

async function checkEmailService() {
  const base = String(process.env.SMTPLITE_API_URL || "").replace(/\/+$/, "");
  if (!base) {
    return {
      ok: false,
      configured: false,
      reachable: false,
      detailsAvailable: false,
      error: "SMTPLITE_API_URL is not configured",
      latencyMs: null,
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  const started = Date.now();
  try {
    const response = await fetch(`${base}/health`, {
      headers: process.env.INTERNAL_SERVER_SECRET
        ? { "x-internal-secret": process.env.INTERNAL_SERVER_SECRET }
        : {},
      signal: controller.signal,
      cache: "no-store",
    });
    const latencyMs = Date.now() - started;
    const data = await response.json().catch(() => null);
    const detailsAvailable = Boolean(data?.process && data?.redisStatus);
    return {
      ok: response.ok && Boolean(data?.ok),
      configured: true,
      reachable: true,
      detailsAvailable,
      status: response.status,
      latencyMs,
      error:
        response.status === 404
          ? "Detailed health is disabled on the email server (VPS_ENABLED is false)"
          : !detailsAvailable
            ? "Detailed VPS diagnostics are unavailable"
            : undefined,
      data,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      reachable: false,
      detailsAvailable: false,
      error: err.name === "AbortError" ? "Health check timed out" : err.message,
      latencyMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function buildHealthSnapshot() {
  const dbConnected = mongoose.connection.readyState === 1;
  const uptimeWindow = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [
    databasePing,
    redis,
    emailService,
    queueRows,
    healthSamples,
  ] = await Promise.all([
    dbConnected
      ? (async () => {
          const started = Date.now();
          try {
            await mongoose.connection.db.admin().ping();
            return { ok: true, latencyMs: Date.now() - started, error: null };
          } catch (err) {
            return { ok: false, latencyMs: Date.now() - started, error: err.message };
          }
        })()
      : Promise.resolve({ ok: false, latencyMs: null, error: "Database not connected" }),
    redisPing().catch((err) => ({
      ok: false,
      backend: "unavailable",
      latencyMs: null,
      error: err.message,
    })),
    checkEmailService(),
    dbConnected
      ? Promise.all([
          Email.countDocuments({ status: "pending" }),
          Email.countDocuments({ status: "sending" }),
          Email.countDocuments({ status: "sent" }),
          Email.countDocuments({ status: "failed" }),
        ])
          .then(([pending, sending, sent, failed]) => ({
            counts: { pending, sending, sent, failed },
          }))
          .catch((err) => ({ error: err.message }))
      : Promise.resolve({ error: "Database not connected" }),
    dbConnected
      ? SystemLog.aggregate([
          {
            $match: {
              category: "health",
              timestamp: { $gte: uptimeWindow },
            },
          },
          {
            $group: {
              _id: "$meta.service",
              total: { $sum: 1 },
              ok: { $sum: { $cond: [{ $eq: ["$meta.ok", true] }, 1, 0] } },
              lastAt: { $max: "$timestamp" },
            },
          },
        ]).catch((err) => ({ error: err.message }))
      : Promise.resolve({ error: "Database not connected" }),
  ]);

  const queue = queueRows.counts || null;
  const mem = process.memoryUsage();

  const uptime = {};
  for (const row of Array.isArray(healthSamples) ? healthSamples : []) {
    uptime[row._id || "unknown"] = {
      total: row.total,
      ok: row.ok,
      percent: row.total ? Math.round((row.ok / row.total) * 10000) / 100 : null,
      lastAt: row.lastAt,
    };
  }

  return {
    userServer: {
      ok: databasePing.ok,
      database: !dbConnected ? "disconnected" : databasePing.ok ? "connected" : "degraded",
      databaseLatencyMs: databasePing.latencyMs,
      databaseError: databasePing.error,
      redis: {
        ...redisStatus(),
        ping: redis,
      },
      queue,
      queueError: queueRows.error || null,
      uptimeSeconds: Math.floor(process.uptime()),
      process: {
        pid: process.pid,
        rss: mem.rss,
        heapUsed: mem.heapUsed,
        heapTotal: mem.heapTotal,
        loadAverage: os.loadavg(),
        freeMemory: os.freemem(),
        totalMemory: os.totalmem(),
        cpuCount: os.cpus().length,
        platform: process.platform,
        nodeVersion: process.version,
      },
      timestamp: new Date().toISOString(),
    },
    emailService,
    uptime,
    uptimeError: Array.isArray(healthSamples) ? null : healthSamples.error,
  };
}

export const getConsoleHealth = async (_req, res) => {
  try {
    const health = await buildHealthSnapshot();
    return res.json({ success: true, health });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getConsoleOverview = async (_req, res) => {
  try {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [
      users,
      verifiedUsers,
      adminUsers,
      newUsers,
      statusRows,
      systemStatusRows,
      topAccounts,
      ticketStatusRows,
      priorityRows,
      openIncidents,
      logLevelRows,
      recentCriticalLogs,
      recentTickets,
      apiKeyCount,
      credentialCount,
      templateCount,
      health,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isVerified: true }),
      User.countDocuments({ adminAccess: true }),
      User.countDocuments({ createdAt: { $gte: since24h } }),
      Email.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Email.aggregate([
        { $match: { isSystem: true } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Email.aggregate([
        { $match: { user: { $ne: null } } },
        {
          $group: {
            _id: "$user",
            total: { $sum: 1 },
            sent: { $sum: { $cond: [{ $eq: ["$status", "sent"] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
            pending: {
              $sum: {
                $cond: [{ $in: ["$status", ["pending", "sending"]] }, 1, 0],
              },
            },
            lastAt: { $max: "$createdAt" },
          },
        },
        { $sort: { total: -1 } },
        { $limit: 12 },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            total: 1,
            sent: 1,
            failed: 1,
            pending: 1,
            lastAt: 1,
            name: "$user.name",
            email: "$user.email",
            role: "$user.role",
          },
        },
      ]),
      SupportTicket.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      SupportTicket.aggregate([{ $group: { _id: "$priority", count: { $sum: 1 } } }]),
      Incident.countDocuments({ status: { $in: ["open", "investigating"] } }),
      SystemLog.aggregate([
        { $match: { timestamp: { $gte: since24h } } },
        { $group: { _id: "$level", count: { $sum: 1 } } },
      ]),
      SystemLog.find({ level: { $in: ["error", "critical"] } })
        .sort({ timestamp: -1 })
        .limit(8)
        .lean(),
      SupportTicket.find({})
        .sort({ createdAt: -1 })
        .limit(6)
        .select("ticketNumber name email subject category priority status createdAt")
        .lean(),
      ApiKey.countDocuments({}),
      AppCredential.countDocuments({}),
      EmailTemplate.countDocuments({}),
      buildHealthSnapshot(),
    ]);

    const toMap = (rows) => Object.fromEntries(rows.map((row) => [row._id, row.count]));
    const statusCounts = toMap(statusRows);
    const totalEmails = Object.values(statusCounts).reduce((sum, value) => sum + value, 0);

    return res.json({
      success: true,
      overview: {
        counts: {
          users,
          verifiedUsers,
          unverifiedUsers: users - verifiedUsers,
          adminUsers,
          newUsers,
          apiKeys: apiKeyCount,
          credentials: credentialCount,
          templates: templateCount,
          tickets: Object.values(toMap(ticketStatusRows)).reduce((a, b) => a + b, 0),
          openIncidents,
        },
        emails: {
          total: totalEmails,
          ...statusCounts,
          system: toMap(systemStatusRows),
        },
        topAccounts,
        tickets: {
          byStatus: toMap(ticketStatusRows),
          byPriority: toMap(priorityRows),
          recent: recentTickets,
        },
        logs: {
          byLevel: toMap(logLevelRows),
          recentCritical: recentCriticalLogs,
        },
        health,
      },
    });
  } catch (err) {
    await writeSystemLog({
      level: "error",
      category: "error",
      message: `Console overview failed: ${err.message}`,
      stack: err.stack || "",
    });
    return res.status(500).json({ success: false, message: "Unable to load overview" });
  }
};

export const getConsoleLogs = async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (req.query.level && req.query.level !== "all") filter.level = req.query.level;
    if (req.query.category && req.query.category !== "all") filter.category = req.query.category;
    if (req.query.service && req.query.service !== "all") filter.service = req.query.service;
    if (req.query.requestId) filter.requestId = String(req.query.requestId).slice(0, 200);
    if (req.query.search) {
      const rx = new RegExp(safeRegex(req.query.search), "i");
      filter.$or = [{ message: rx }, { path: rx }, { userEmail: rx }, { ip: rx }];
    }
    const range = dateRange(req.query);
    if (range) filter.timestamp = range;

    const [items, total, levels, categories] = await Promise.all([
      SystemLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).lean(),
      SystemLog.countDocuments(filter),
      SystemLog.distinct("level"),
      SystemLog.distinct("category"),
    ]);

    return res.json({
      success: true,
      items,
      total,
      page,
      pages: Math.ceil(total / limit),
      filters: { levels, categories },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const resolveConsoleLog = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid log ID" });
    }

    const log = await SystemLog.findById(req.params.id);
    if (!log) return res.status(404).json({ success: false, message: "Log not found" });
    if (!["error", "critical"].includes(log.level)) {
      return res.status(400).json({
        success: false,
        message: "Only error and critical logs can be marked resolved",
      });
    }
    if (log.resolvedAt) return res.json({ success: true, log, alreadyResolved: true });

    const resolvedLog = await SystemLog.findOneAndUpdate(
      { _id: log._id, level: { $in: ["error", "critical"] }, resolvedAt: null },
      {
        $set: {
          resolvedAt: new Date(),
          resolvedBy: req.consoleUser._id,
          resolvedByEmail: req.consoleUser.email,
          resolutionNote: String(req.body?.resolutionNote || "").trim().slice(0, 2000),
        },
      },
      { new: true },
    );
    if (!resolvedLog) {
      const currentLog = await SystemLog.findById(log._id);
      if (currentLog?.resolvedAt) {
        return res.json({ success: true, log: currentLog, alreadyResolved: true });
      }
      return res.status(409).json({ success: false, message: "Log changed; refresh and try again" });
    }

    await writeSystemLog({
      level: "info",
      category: "error-resolution",
      message: `Error log marked resolved: ${resolvedLog.message}`,
      requestId: req.requestId,
      userId: String(req.consoleUser._id),
      userEmail: req.consoleUser.email,
      meta: { logId: String(resolvedLog._id), level: resolvedLog.level },
    });

    return res.json({ success: true, log: resolvedLog });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getConsoleUsers = async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (req.query.role && req.query.role !== "all") filter.role = req.query.role;
    if (req.query.verified === "true") filter.isVerified = true;
    if (req.query.verified === "false") filter.isVerified = false;
    if (req.query.admin === "true") filter.adminAccess = true;
    if (req.query.admin === "false") filter.adminAccess = false;
    if (req.query.search) {
      const rx = new RegExp(safeRegex(req.query.search), "i");
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("-password -verificationToken -resetPasswordToken -resetPasswordExpires -pendingEmail -pendingEmailOtpHash -pendingEmailOtpExpires -pendingEmailOtpAttempts -pendingEmailOtpSentAt -consoleOtpHash -consoleOtpExpires -consoleOtpAttempts -consoleOtpSentAt")
        .lean(),
      User.countDocuments(filter),
    ]);

    const ids = users.map((user) => user._id);
    const emailStats = ids.length
      ? await Email.aggregate([
          { $match: { user: { $in: ids } } },
          {
            $group: {
              _id: "$user",
              total: { $sum: 1 },
              sent: { $sum: { $cond: [{ $eq: ["$status", "sent"] }, 1, 0] } },
              failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
            },
          },
        ])
      : [];
    const statsMap = Object.fromEntries(emailStats.map((row) => [String(row._id), row]));

    return res.json({
      success: true,
      items: users.map((user) => ({
        ...user,
        emailStats: statsMap[String(user._id)] || { total: 0, sent: 0, failed: 0 },
      })),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getConsoleUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid user id" });
    }
    const user = await User.findById(id)
      .select("-password -verificationToken -resetPasswordToken -resetPasswordExpires -pendingEmail -pendingEmailOtpHash -pendingEmailOtpExpires -pendingEmailOtpAttempts -pendingEmailOtpSentAt -consoleOtpHash -consoleOtpExpires -consoleOtpAttempts -consoleOtpSentAt")
      .lean();
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const [emails, emailStats, apiKeys, credentials, templates, tickets, logs] = await Promise.all([
      Email.find({ user: id }).sort({ createdAt: -1 }).limit(15).lean(),
      Email.aggregate([
        { $match: { user: new mongoose.Types.ObjectId(id) } },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),
      ApiKey.find({ user: id }).select("name active lastUsedAt usageCount createdAt").lean().catch(() => []),
      AppCredential.find({ createdBy: id }).select("appName appUserEmail createdAt updatedAt").lean().catch(() => []),
      EmailTemplate.countDocuments({ owner: id }).catch(() => 0),
      SupportTicket.find({ $or: [{ user: id }, { email: user.email }] })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean()
        .catch(() => []),
      SystemLog.find({ $or: [{ userId: id }, { userEmail: user.email }] })
        .sort({ timestamp: -1 })
        .limit(15)
        .lean(),
    ]);

    return res.json({
      success: true,
      user,
      stats: {
        emails: Object.fromEntries(emailStats.map((row) => [row._id, row.count])),
        apiKeys: apiKeys.length,
        credentials: credentials.length,
        templates,
        tickets: tickets.length,
      },
      recentEmails: emails,
      apiKeys,
      credentials,
      tickets,
      recentLogs: logs,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateConsoleUserAccess = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid user id" });
    }
    const role = String(req.body?.role || "");
    const adminAccess = Boolean(req.body?.adminAccess);
    if (!["user", "employee", "admin", "administrative"].includes(role)) {
      return res.status(400).json({ success: false, message: "Invalid role" });
    }
    if (CONSOLE_ROLES.includes(role) && !adminAccess) {
      return res.status(400).json({ success: false, message: "Console roles require admin access" });
    }
    if (String(req.consoleUser._id) === id && !adminAccess) {
      return res.status(400).json({ success: false, message: "You cannot revoke your own console access" });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { role, adminAccess } },
      { new: true, runValidators: true }
    ).select("name email role adminAccess isVerified lastLoginAt createdAt");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    if (!adminAccess || role === "user") {
      await AdminSession.updateMany(
        { user: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    await writeSystemLog({
      level: "warn",
      category: "security",
      message: "Console user access updated",
      userId: String(user._id),
      userEmail: user.email,
      requestId: req.requestId,
      meta: {
        actor: String(req.consoleUser._id),
        actorEmail: req.consoleUser.email,
        role,
        adminAccess,
      },
    });

    return res.json({ success: true, user });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getConsoleEmails = async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
    if (req.query.scope === "system") {
      filter.$or = [{ isSystem: true }, { from: process.env.SMTPLITE_RELAY_USER || process.env.SMTP_RELAY_USER }];
    } else if (req.query.scope === "user") {
      filter.isSystem = false;
    }
    if (req.query.userId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.userId)) {
        return res.status(400).json({ success: false, message: "Invalid user id" });
      }
      filter.user = req.query.userId;
    }
    if (req.query.search) {
      const rx = new RegExp(safeRegex(req.query.search), "i");
      filter.$and = [{ $or: [{ to: rx }, { from: rx }, { subject: rx }] }];
    }
    const range = dateRange(req.query);
    if (range) filter.createdAt = range;

    const [items, total, statusRows] = await Promise.all([
      Email.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Email.countDocuments(filter),
      Email.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);

    const userIds = [...new Set(items.map((item) => (item.user ? String(item.user) : "")).filter(Boolean))];
    const users = userIds.length
      ? await User.find({ _id: { $in: userIds } }).select("name email role").lean()
      : [];
    const userMap = Object.fromEntries(users.map((user) => [String(user._id), user]));

    return res.json({
      success: true,
      items: items.map((item) => ({
        ...item,
        user: item.user ? userMap[String(item.user)] || { _id: item.user } : null,
      })),
      total,
      page,
      pages: Math.ceil(total / limit),
      statusCounts: Object.fromEntries(statusRows.map((row) => [row._id, row.count])),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getConsoleEmail = async (req, res) => {
  try {
    const email = await Email.findById(req.params.id).lean();
    if (!email) return res.status(404).json({ success: false, message: "Email not found" });
    const user = email.user ? await User.findById(email.user).select("name email role").lean() : null;
    return res.json({ success: true, email: { ...email, user } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const retryConsoleEmail = async (req, res) => {
  try {
    const email = await Email.findById(req.params.id);
    if (!email) return res.status(404).json({ success: false, message: "Email not found" });
    if (email.status === "sending") {
      return res.status(409).json({ success: false, message: "Email is currently sending" });
    }

    email.status = "pending";
    email.nextAttemptAt = new Date();
    email.lastError = "";
    email.attempts = 0;
    email.events.push({ status: "pending", at: new Date(), error: "Manual retry from console" });
    await email.save();

    await writeSystemLog({
      level: "info",
      category: "email",
      message: `Console retry queued for email ${email._id}`,
      requestId: req.requestId,
      meta: { emailId: String(email._id), actor: String(req.consoleUser._id) },
    });
    return res.json({ success: true, email });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteConsoleEmail = async (req, res) => {
  try {
    const email = await Email.findByIdAndDelete(req.params.id);
    if (!email) return res.status(404).json({ success: false, message: "Email not found" });
    await writeSystemLog({
      level: "warn",
      category: "email",
      message: `Console deleted email log ${email._id}`,
      requestId: req.requestId,
      meta: { actor: String(req.consoleUser._id), emailId: String(email._id) },
    });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getConsoleTickets = async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
    if (req.query.priority && req.query.priority !== "all") filter.priority = req.query.priority;
    if (req.query.category && req.query.category !== "all") filter.category = req.query.category;
    if (req.query.search) {
      const rx = new RegExp(safeRegex(req.query.search), "i");
      filter.$or = [{ ticketNumber: rx }, { name: rx }, { email: rx }, { subject: rx }];
    }
    const range = dateRange(req.query);
    if (range) filter.createdAt = range;

    const [items, total, statusRows, priorityRows] = await Promise.all([
      SupportTicket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      SupportTicket.countDocuments(filter),
      SupportTicket.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      SupportTicket.aggregate([{ $group: { _id: "$priority", count: { $sum: 1 } } }]),
    ]);

    return res.json({
      success: true,
      items,
      total,
      page,
      pages: Math.ceil(total / limit),
      statusCounts: Object.fromEntries(statusRows.map((row) => [row._id, row.count])),
      priorityCounts: Object.fromEntries(priorityRows.map((row) => [row._id, row.count])),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getConsoleTicket = async (req, res) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id)
      .populate("user", "name email role")
      .populate("assignedTo", "name email role")
      .populate("relatedIncident", "title severity status")
      .lean();
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    return res.json({ success: true, ticket });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateConsoleTicket = async (req, res) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });

    const allowedStatus = ["open", "in_progress", "waiting", "resolved", "closed"];
    const allowedPriority = ["low", "normal", "high", "urgent", "critical"];
    if (req.body.status && !allowedStatus.includes(req.body.status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    if (req.body.priority && !allowedPriority.includes(req.body.priority)) {
      return res.status(400).json({ success: false, message: "Invalid priority" });
    }

    if (req.body.status) ticket.status = req.body.status;
    if (req.body.priority) ticket.priority = req.body.priority;
    if (req.body.assignedTo && mongoose.Types.ObjectId.isValid(req.body.assignedTo)) {
      ticket.assignedTo = req.body.assignedTo;
      const assignee = await User.findById(req.body.assignedTo).select("role").lean();
      ticket.assignedRole = assignee?.role || "";
    }
    if (req.body.status === "resolved") {
      ticket.resolvedAt = new Date();
      ticket.resolvedBy = req.consoleUser._id;
      if (req.body.resolution) ticket.resolution = String(req.body.resolution).slice(0, 4000);
    }
    await ticket.save();
    await bumpSupportTicketCacheVersion();

    await writeSystemLog({
      level: "info",
      category: "support",
      message: `Ticket ${ticket.ticketNumber} updated`,
      requestId: req.requestId,
      meta: { actor: String(req.consoleUser._id), status: ticket.status, priority: ticket.priority },
    });
    return res.json({ success: true, ticket });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const addConsoleTicketNote = async (req, res) => {
  try {
    const body = String(req.body?.body || "").trim();
    if (!body) return res.status(400).json({ success: false, message: "Note body is required" });
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });

    ticket.notes.push({
      author: req.consoleUser._id,
      authorEmail: req.consoleUser.email,
      authorRole: req.consoleUser.role,
      body: body.slice(0, 5000),
      internal: req.body?.internal !== false,
      createdAt: new Date(),
    });
    if (!["resolved", "closed"].includes(ticket.status)) {
      ticket.status = "in_progress";
    }
    await ticket.save();
    await bumpSupportTicketCacheVersion();
    return res.json({ success: true, ticket });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const resolveConsoleTicket = async (req, res) => {
  try {
    const resolution = String(req.body?.resolution || "").trim();
    if (!resolution) {
      return res.status(400).json({ success: false, message: "Resolution is required" });
    }
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });

    ticket.status = "resolved";
    ticket.resolution = resolution.slice(0, 5000);
    ticket.resolvedAt = new Date();
    ticket.resolvedBy = req.consoleUser._id;
    ticket.notes.push({
      author: req.consoleUser._id,
      authorEmail: req.consoleUser.email,
      authorRole: req.consoleUser.role,
      body: `Resolved: ${resolution}`.slice(0, 5000),
      internal: false,
      createdAt: new Date(),
    });
    await ticket.save();
    await bumpSupportTicketCacheVersion();

    sendEmail(
      {
        to: ticket.email,
        subject: `[${ticket.ticketNumber}] Your support request was resolved`,
        html: `<p>Hello ${escapeHtml(ticket.name)},</p><p>Your support request <strong>${escapeHtml(ticket.ticketNumber)}</strong> has been resolved.</p><p>${escapeHtml(resolution)}</p>`,
        type: "support-resolution",
        meta: { ticketId: String(ticket._id) },
        from: process.env.SMTPLITE_RELAY_USER || undefined,
      },
      { waitForStatus: false }
    ).catch(() => {});

    return res.json({ success: true, ticket });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getConsoleIncidents = async (req, res) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
    if (req.query.severity && req.query.severity !== "all") filter.severity = req.query.severity;
    if (req.query.search) {
      const rx = new RegExp(safeRegex(req.query.search), "i");
      filter.$or = [{ title: rx }, { summary: rx }];
    }
    const [items, total] = await Promise.all([
      Incident.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("createdBy", "name email role")
        .lean(),
      Incident.countDocuments(filter),
    ]);
    return res.json({ success: true, items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createConsoleIncident = async (req, res) => {
  try {
    const title = String(req.body?.title || "").trim();
    const summary = String(req.body?.summary || "").trim();
    const severity = ["low", "medium", "high", "critical"].includes(req.body?.severity)
      ? req.body.severity
      : "high";
    if (!title || !summary) {
      return res.status(400).json({ success: false, message: "Title and summary are required" });
    }

    const incident = await Incident.create({
      title: title.slice(0, 200),
      summary: summary.slice(0, 8000),
      severity,
      status: "open",
      createdBy: req.consoleUser._id,
      createdByEmail: req.consoleUser.email,
      createdByRole: req.consoleUser.role,
      relatedTicket: req.body?.relatedTicket && mongoose.Types.ObjectId.isValid(req.body.relatedTicket)
        ? req.body.relatedTicket
        : null,
      notes: req.body?.note
        ? [
            {
              author: req.consoleUser._id,
              authorEmail: req.consoleUser.email,
              authorRole: req.consoleUser.role,
              body: String(req.body.note).slice(0, 5000),
            },
          ]
        : [],
    });

    if (severity === "critical") {
      await notifyAdministrators({
        subject: `[INCIDENT] ${incident.title}`,
        html: `<p><strong>Critical incident opened</strong></p><p>${escapeHtml(incident.summary)}</p><p>Opened by ${escapeHtml(req.consoleUser.email)}</p>`,
        meta: { incidentId: String(incident._id) },
      });
    }

    await writeSystemLog({
      level: severity === "critical" ? "critical" : "warn",
      category: "incident",
      message: `Incident opened: ${incident.title}`,
      requestId: req.requestId,
      meta: { incidentId: String(incident._id), severity, actor: req.consoleUser.email },
    });
    return res.status(201).json({ success: true, incident });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateConsoleIncident = async (req, res) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: "Incident not found" });
    const allowedStatuses = ["open", "investigating", "mitigated", "resolved"];
    const allowedSeverities = ["low", "medium", "high", "critical"];
    if (req.body.status && !allowedStatuses.includes(req.body.status)) {
      return res.status(400).json({ success: false, message: "Invalid incident status" });
    }
    if (req.body.severity && !allowedSeverities.includes(req.body.severity)) {
      return res.status(400).json({ success: false, message: "Invalid incident severity" });
    }
    const previousStatus = incident.status;
    if (req.body.status) {
      incident.status = req.body.status;
      if (req.body.status === "resolved" && !incident.resolvedAt) {
        incident.resolvedAt = new Date();
        incident.resolvedBy = req.consoleUser._id;
        incident.resolvedByEmail = req.consoleUser.email;
      } else if (req.body.status !== "resolved") {
        incident.resolvedAt = null;
        incident.resolvedBy = null;
        incident.resolvedByEmail = "";
      }
    }
    if (req.body.severity) incident.severity = req.body.severity;

    if (req.body.status && req.body.status !== previousStatus) {
      await incident.save();
      await writeSystemLog({
        level: req.body.status === "resolved" ? "info" : "warn",
        category: "incident",
        message: `Incident status changed: ${incident.title} (${previousStatus} → ${incident.status})`,
        requestId: req.requestId,
        userId: String(req.consoleUser._id),
        userEmail: req.consoleUser.email,
        meta: { incidentId: String(incident._id), status: incident.status },
      });
    } else {
      await incident.save();
    }
    return res.json({ success: true, incident });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const addConsoleIncidentNote = async (req, res) => {
  try {
    const body = String(req.body?.body || "").trim();
    if (!body) return res.status(400).json({ success: false, message: "Note body is required" });
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: "Incident not found" });
    incident.notes.push({
      author: req.consoleUser._id,
      authorEmail: req.consoleUser.email,
      authorRole: req.consoleUser.role,
      body: body.slice(0, 5000),
    });
    await incident.save();
    return res.json({ success: true, incident });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
