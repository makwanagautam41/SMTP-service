import mongoose from "mongoose";
import crypto from "crypto";
import SupportTicket from "../models/SupportTicket.js";
import Incident from "../models/Incident.js";
import Email from "../models/Email.js";
import SystemLog from "../models/SystemLog.js";
import { writeSystemLog } from "../utils/systemLog.js";
import { redisGet, redisSet } from "../utils/redis.js";
import {
  bumpSupportTicketCacheVersion,
  getSupportTicketCacheVersion,
} from "../utils/supportTicketCache.js";
import { escapeHtml } from "../utils/escapeHtml.js";
import {
  notifyAdministrators,
  sendTicketAcknowledgment,
} from "../utils/notifications.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CATEGORIES = ["general", "delivery", "account", "billing", "security", "bug", "urgent"];
const TICKET_STATUSES = ["open", "in_progress", "waiting", "resolved", "closed"];
const TICKET_CACHE_TTL_MS = Number(process.env.SUPPORT_TICKET_CACHE_TTL_MS || 15000);
const DUPLICATE_WINDOW_MS = Number(process.env.SUPPORT_DUPLICATE_WINDOW_MS || 90000);

function ticketNumber() {
  const stamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `TKT-${stamp}-${random}`;
}

function clean(value, max = 5000) {
  return String(value || "").trim().slice(0, max);
}

function sendExistingTicket(res, ticket) {
  return res.status(200).json({
    success: true,
    message: "This request was already received. We will follow up by email.",
    idempotent: true,
    ticket: publicTicket(ticket),
  });
}

function publicTicket(ticket) {
  const obj = typeof ticket.toObject === "function" ? ticket.toObject() : { ...ticket };
  return {
    _id: obj._id,
    ticketNumber: obj.ticketNumber,
    name: obj.name,
    email: obj.email,
    subject: obj.subject,
    message: obj.message,
    category: obj.category,
    priority: obj.priority,
    status: obj.status,
    resolution: obj.resolution || "",
    resolvedAt: obj.resolvedAt || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    relatedIncident: obj.relatedIncident || null,
    notes: (obj.notes || [])
      .filter((note) => !note.internal)
      .map((note) => ({
        _id: note._id,
        authorEmail: note.authorEmail,
        authorRole: note.authorRole,
        body: note.body,
        createdAt: note.createdAt,
      })),
  };
}

export const submitContact = async (req, res) => {
  try {
    // Honeypot field: real users never fill this.
    if (String(req.body?.website || "").trim()) {
      return res.status(201).json({
        success: true,
        message: "Your request has been received.",
      });
    }

    const name = clean(req.body?.name, 120);
    const email = clean(req.body?.email, 200).toLowerCase();
    const subject = clean(req.body?.subject, 200);
    const message = clean(req.body?.message, 10000);
    const category = CATEGORIES.includes(req.body?.category) ? req.body.category : "general";
    const urgent = Boolean(req.body?.urgent) || category === "urgent" || category === "security";
    const relatedEmailId = clean(req.body?.relatedEmailId, 100);
    let priority = urgent ? "critical" : "normal";
    if (!urgent && category === "delivery") priority = "high";
    if (!urgent && category === "billing") priority = "high";

    if (!name || !EMAIL_PATTERN.test(email) || !subject || message.length < 10) {
      return res.status(400).json({
        success: false,
        message: "Name, email, subject, and a message of at least 10 characters are required",
      });
    }

    const clientRequestId = clean(
      req.body?.clientRequestId || req.headers["idempotency-key"],
      120,
    );
    if (
      clientRequestId &&
      !/^[A-Za-z0-9._:-]{8,120}$/.test(clientRequestId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid client request id",
      });
    }

    // A timed-out request may be retried by the browser or API client. Return
    // the original ticket instead of creating a second one.
    if (clientRequestId) {
      const existing = await SupportTicket.findOne({ clientRequestId }).lean();
      if (existing) {
        if (
          existing.email !== email ||
          existing.name !== name ||
          existing.subject !== subject ||
          existing.message !== message ||
          existing.category !== category ||
          existing.priority !== priority ||
          existing.relatedEmailId !== relatedEmailId
        ) {
          return res.status(409).json({
            success: false,
            message: "This request id was already used for a different request",
          });
        }
        return sendExistingTicket(res, existing);
      }
    }

    // Older clients do not send an idempotency key. Treat an identical
    // submission within the short window as the same request.
    const duplicate = await SupportTicket.findOne({
      email,
      subject,
      message,
      createdAt: { $gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
    })
      .sort({ createdAt: -1 })
      .lean();
    if (duplicate) return sendExistingTicket(res, duplicate);

    let ticket;
    try {
      ticket = await SupportTicket.create({
        ticketNumber: ticketNumber(),
        user: req.user?._id || null,
        name,
        email,
        subject,
        message,
        category,
        priority,
        status: "open",
        relatedEmailId,
        clientRequestId: clientRequestId || undefined,
      });
    } catch (err) {
      if (err?.code === 11000 && clientRequestId) {
        const existing = await SupportTicket.findOne({ clientRequestId }).lean();
        if (existing) return sendExistingTicket(res, existing);
      }
      throw err;
    }

    await bumpSupportTicketCacheVersion();

    let adminNotification;
    if (priority === "critical") {
      const incident = await Incident.create({
        title: `Critical support request: ${subject}`,
        summary: message,
        severity: "critical",
        status: "open",
        createdBy: req.user?._id || null,
        createdByEmail: email,
        createdByRole: req.user?.role || "user",
        relatedTicket: ticket._id,
        notes: [
          {
            author: req.user?._id || null,
            authorEmail: email,
            authorRole: req.user?.role || "user",
            body: "Automatically opened from an urgent support ticket.",
          },
        ],
      });
      ticket.relatedIncident = incident._id;
      await ticket.save();

      adminNotification = notifyAdministrators({
        subject: `[CRITICAL] ${ticket.ticketNumber}: ${subject}`,
        html: `
          <p><strong>An urgent support request was submitted.</strong></p>
          <p><strong>Ticket:</strong> ${escapeHtml(ticket.ticketNumber)}<br />
          <strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;<br />
          <strong>Category:</strong> ${escapeHtml(category)}<br />
          <strong>Priority:</strong> ${escapeHtml(priority)}</p>
          <p style="white-space:pre-wrap">${escapeHtml(message)}</p>
          <p>Open the admin console to assign, reply, or attach a critical incident note.</p>
        `,
        meta: {
          ticketId: String(ticket._id),
          incidentId: String(incident._id),
          category,
          priority,
        },
      });
    } else {
      adminNotification = notifyAdministrators({
        subject: `[${ticket.ticketNumber}] ${subject}`,
        html: `
          <p><strong>New support request</strong></p>
          <p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;<br />
          <strong>Category:</strong> ${escapeHtml(category)}<br />
          <strong>Priority:</strong> ${escapeHtml(priority)}</p>
          <p style="white-space:pre-wrap">${escapeHtml(message)}</p>
        `,
        meta: { ticketId: String(ticket._id), category, priority },
      });
    }

    // Both notifications are independent. Run them together and do not let a
    // slow or unreachable email API push the HTTP response past the Vercel
    // timeout — the ticket already exists at this point.
    await Promise.allSettled([adminNotification, sendTicketAcknowledgment(ticket)]);

    await writeSystemLog({
      level: priority === "critical" ? "critical" : "info",
      category: "support",
      message: `Support ticket submitted ${ticket.ticketNumber}`,
      userId: req.user?._id ? String(req.user._id) : "",
      userEmail: email,
      ip: req.ip,
      userAgent: req.headers["user-agent"] || "",
      requestId: req.requestId,
      meta: {
        ticketId: String(ticket._id),
        category,
        priority,
        urgent,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Your request has been received. We will follow up by email.",
      ticket: publicTicket(ticket),
    });
  } catch (err) {
    await writeSystemLog({
      level: "error",
      category: "error",
      message: `Contact submission failed: ${err.message}`,
      stack: err.stack || "",
      requestId: req.requestId,
    });
    return res.status(500).json({ success: false, message: "Unable to submit your request" });
  }
};

export const getMyTickets = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const requestedStatus = String(req.query.status || "").toLowerCase();
    const statusFilter = TICKET_STATUSES.includes(requestedStatus)
      ? requestedStatus
      : null;

    const match = {
      $or: [{ user: req.user._id }, { email: req.user.email }],
    };

    const version = await getSupportTicketCacheVersion();
    const cacheKey = [
      "support:my-tickets",
      String(req.user._id),
      version,
      statusFilter || "all",
      page,
      limit,
    ].join(":");
    const cached = await redisGet(cacheKey).catch(() => null);
    if (cached) {
      try {
        const payload = JSON.parse(cached);
        res.set("Cache-Control", "private, max-age=10, stale-while-revalidate=30");
        res.set("Vary", "Authorization, Cookie");
        return res.json(payload);
      } catch {
        // Ignore a corrupt cache entry and rebuild it.
      }
    }

    const [result] = await SupportTicket.aggregate([
      { $match: match },
      {
        $facet: {
          items: [
            ...(statusFilter ? [{ $match: { status: statusFilter } }] : []),
            { $sort: { createdAt: -1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
          ],
          counts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        },
      },
    ]);

    const counts = Object.fromEntries(TICKET_STATUSES.map((status) => [status, 0]));
    for (const row of result?.counts || []) {
      if (row?._id && counts[row._id] !== undefined) counts[row._id] = row.count;
    }
    const total = statusFilter
      ? counts[statusFilter] || 0
      : Object.values(counts).reduce((sum, count) => sum + count, 0);

    const payload = {
      success: true,
      items: (result?.items || []).map(publicTicket),
      counts,
      total,
      page,
      pages: Math.ceil(total / limit),
    };

    await redisSet(cacheKey, JSON.stringify(payload), TICKET_CACHE_TTL_MS).catch(
      () => {},
    );
    res.set("Cache-Control", "private, max-age=10, stale-while-revalidate=30");
    res.set("Vary", "Authorization, Cookie");
    return res.json(payload);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getMyTicket = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid ticket id" });
    }
    const ticket = await SupportTicket.findOne({
      _id: req.params.id,
      $or: [{ user: req.user._id }, { email: req.user.email }],
    }).lean();
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    return res.json({ success: true, ticket: publicTicket(ticket) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const replyToMyTicket = async (req, res) => {
  try {
    const body = clean(req.body?.body, 5000);
    if (!body) return res.status(400).json({ success: false, message: "Message is required" });
    const clientRequestId = clean(req.body?.clientRequestId, 120);

    const ticket = await SupportTicket.findOne({
      _id: req.params.id,
      $or: [{ user: req.user._id }, { email: req.user.email }],
    });
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    if (ticket.status === "closed") {
      return res.status(409).json({ success: false, message: "This ticket is closed" });
    }
    if (
      clientRequestId &&
      ticket.notes.some(
        (note) => note.clientRequestId === clientRequestId && note.body === body,
      )
    ) {
      return res.json({
        success: true,
        idempotent: true,
        ticket: publicTicket(ticket),
      });
    }
    if (
      clientRequestId &&
      ticket.notes.some((note) => note.clientRequestId === clientRequestId)
    ) {
      return res.status(409).json({
        success: false,
        message: "This request id was already used for a different reply",
      });
    }

    ticket.notes.push({
      author: req.user._id,
      authorEmail: req.user.email,
      authorRole: req.user.role,
      body,
      internal: false,
      clientRequestId,
      createdAt: new Date(),
    });
    if (ticket.status === "resolved") ticket.status = "open";
    else ticket.status = "waiting";
    await ticket.save();
    await bumpSupportTicketCacheVersion();

    await notifyAdministrators({
      subject: `[${ticket.ticketNumber}] New reply from ${ticket.email}`,
      html: `<p>A user replied to ticket <strong>${escapeHtml(ticket.ticketNumber)}</strong>.</p><p style="white-space:pre-wrap">${escapeHtml(body)}</p>`,
      meta: { ticketId: String(ticket._id) },
    });

    return res.json({ success: true, ticket: publicTicket(ticket) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getPublicIncidents = async (_req, res) => {
  try {
    const items = await Incident.find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .select("title summary severity status createdAt updatedAt resolvedAt")
      .lean();
    return res.json({ success: true, items });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getMyIssues = async (req, res) => {
  try {
    const [tickets, incidents, recentEmails, recentLogs] = await Promise.all([
      SupportTicket.find({ $or: [{ user: req.user._id }, { email: req.user.email }] })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      Incident.find({ status: { $ne: "resolved" } })
        .sort({ createdAt: -1 })
        .limit(10)
        .select("title summary severity status createdAt updatedAt")
        .lean(),
      Email.find({ user: req.user._id, status: { $in: ["failed", "pending", "sending"] } })
        .sort({ createdAt: -1 })
        .limit(10)
        .select("to subject status lastError attempts createdAt")
        .lean(),
      SystemLog.find({ userId: String(req.user._id) })
        .sort({ timestamp: -1 })
        .limit(10)
        .select("timestamp level category message path statusCode")
        .lean(),
    ]);

    return res.json({
      success: true,
      tickets: tickets.map(publicTicket),
      incidents,
      recentEmails,
      recentLogs,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
