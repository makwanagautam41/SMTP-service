import nodemailer from "nodemailer";
import dns from "dns/promises";
import crypto from "crypto";
import Email from "../models/Email.js";
import ApiKey from "../models/ApiKey.js";
import AppCredential from "../models/AppCredential.js";
import { decrypt } from "../utils/encryption.util.js";
import { error, info } from "../utils/logger.js";
import { emitEmailEvent } from "../routes/emailEventsRoutes.js";
import {
  analyzeDeliverability,
  buildDeliverableMessage,
} from "../utils/deliverability.js";
import { writeSystemLog } from "../utils/systemLog.js";
import { isEmailDeliveryEnabled } from "../utils/emailDeliveryPolicy.js";

const transporterCache = new Map();

function createWorker(env) {
  const WORKER_ID = env.WORKER_ID || `wkr_${crypto.randomUUID()}`;
  const BATCH_SIZE = Number(env.WORKER_BATCH_SIZE || 10);
  const MAX_PARALLEL = Number(env.MAX_PARALLEL_EMAILS || 5);
  const domainCache = new Map();

  async function validateEmailDomain(to) {
    try {
      const d = to.split("@")[1];
      if (!d) return false;
      if (domainCache.has(d)) return domainCache.get(d);
      const mx = await dns.resolveMx(d);
      const ok = mx && mx.length > 0;
      domainCache.set(d, ok);
      setTimeout(() => domainCache.delete(d), 3600000);
      return ok;
    } catch {
      return false;
    }
  }

  function getTransporter(config, key) {
    if (transporterCache.has(key)) return transporterCache.get(key);
    const t = nodemailer.createTransport(config);
    transporterCache.set(key, t);
    setTimeout(() => transporterCache.delete(key), 600000);
    return t;
  }

  async function claimNext() {
    const now = new Date();
    const maxRetries = Number(env.MAX_RETRIES || 3);
    // Recover messages left in the sending state by a crashed worker.
    await Email.updateMany(
      { status: "sending", claimedAt: { $lt: new Date(Date.now() - 10 * 60 * 1000) } },
      { $set: { status: "pending", nextAttemptAt: now }, $unset: { processingBy: 1, claimedAt: 1 } },
    );
    const claimed = await Email.findOneAndUpdate(
      {
        nextAttemptAt: { $lte: now },
        $or: [
          { status: "pending" },
          { status: "failed", attempts: { $lt: maxRetries }, nextAttemptAt: { $ne: null } },
        ],
      },
      { $set: { status: "sending", claimedAt: now, processingBy: WORKER_ID } },
      { sort: { createdAt: 1 }, new: true },
    );

    return claimed;
  }

  async function processClaimed(claimed) {
    try {
      const deliveryEnabled = await isEmailDeliveryEnabled({
        isSystem: claimed.isSystem === true,
        type: claimed.type,
      });
      if (!deliveryEnabled) {
        const reason = "Email delivery disabled by an administrator";
        const result = await Email.updateOne(
          { _id: claimed._id, status: "sending", processingBy: WORKER_ID },
          {
            $set: { status: "suppressed", lastError: reason, nextAttemptAt: null },
            $push: { events: { status: "suppressed", at: new Date(), error: reason } },
            $unset: { processingBy: 1, claimedAt: 1 },
          },
        );
        if (result.modifiedCount !== 1) return;

        emitEmailEvent(claimed._id.toString(), {
          status: "suppressed",
          error: reason,
        });
        writeSystemLog({
          level: "warn",
          category: "email",
          message: `Email suppressed by delivery policy ${claimed._id}`,
          service: "smtp-service-server",
          meta: {
            emailId: String(claimed._id),
            type: claimed.type || "system-other",
            isSystem: Boolean(claimed.isSystem),
          },
        }).catch(() => {});
        return;
      }

      await Email.updateOne(
        { _id: claimed._id, status: "sending", processingBy: WORKER_ID },
        { $push: { events: { status: "sending", at: new Date() } } },
      );
      emitEmailEvent(claimed._id.toString(), "sending");

      const valid = await validateEmailDomain(claimed.to);

      if (!valid) {
        const msg = "Domain not found or has no MX records";

        const r = await Email.updateOne(
          { _id: claimed._id, status: "sending", processingBy: WORKER_ID },
          {
            $set: { status: "failed", lastError: msg, nextAttemptAt: null },
            $inc: { attempts: 1 },
            $push: { events: { status: "failed", at: new Date(), error: msg } },
            $unset: { processingBy: 1, claimedAt: 1 },
          },
        );

        if (r.modifiedCount === 0) {
          await Email.updateOne(
            { _id: claimed._id, status: "sending" },
            {
              $set: { status: "failed", lastError: msg, nextAttemptAt: null },
              $inc: { attempts: 1 },
            $push: { events: { status: "failed", at: new Date(), error: msg } },
              $unset: { processingBy: 1, claimedAt: 1 },
            },
          );
        }

        emitEmailEvent(claimed._id.toString(), {
          status: "failed",
          error: msg,
        });

        error(`Worker ${WORKER_ID}: invalid domain for email ${claimed._id} → ${msg}`);
        return;
      }

      const isSystemEmail = claimed.isSystem === true;
      let cfg, sender, cacheKey;

      if (isSystemEmail) {
        if (!env.SMTP_RELAY_USER || !env.SMTP_RELAY_PASS) {
          throw new Error("System SMTP relay credentials (SMTP_RELAY_USER / SMTP_RELAY_PASS) are not configured");
        }
        cfg = {
          host: env.SMTP_RELAY_HOST || "smtp.gmail.com",
          port: Number(env.SMTP_RELAY_PORT || 587),
          secure: String(env.SMTP_RELAY_SECURE || "false") === "true",
          requireTLS: true,
          auth: { user: env.SMTP_RELAY_USER, pass: env.SMTP_RELAY_PASS },
          tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
          pool: true,
          maxConnections: 5,
          maxMessages: 100,
        };

        sender = env.SMTP_RELAY_USER;
        cacheKey = `system_${env.SMTP_RELAY_USER}`;
      } else {
        let cred = null;
        const explicitCredId = claimed.appCredential || claimed.meta?.appCredentialId;

        if (explicitCredId) {
          cred = await AppCredential.findOne({
            _id: explicitCredId,
            createdBy: claimed.user,
          }).select("+appPassword appUserEmail appName createdBy updatedAt");
        }

        if (!cred && claimed.meta?.apiKeyId) {
          const apiKey = await ApiKey.findOne({
            _id: claimed.meta.apiKeyId,
            user: claimed.user,
          }).select("appCredential");
          if (apiKey?.appCredential) {
            cred = await AppCredential.findOne({
              _id: apiKey.appCredential,
              createdBy: claimed.user,
            }).select("+appPassword appUserEmail appName createdBy updatedAt");
          }
        }

        if (!cred) {
          cred = await AppCredential.findOne({
            createdBy: claimed.user,
          })
            .sort({ createdAt: 1 })
            .select("+appPassword appUserEmail appName createdBy updatedAt");
        }

        if (!cred) throw new Error("User has no app credentials configured");

        const pass = decrypt(cred.appPassword)?.trim();
        if (!cred.appUserEmail || !pass) {
          throw new Error("App credential is missing sender email or password");
        }

        cfg = {
          host: env.SMTP_RELAY_HOST || "smtp.gmail.com",
          port: Number(env.SMTP_RELAY_PORT || 587),
          secure: String(env.SMTP_RELAY_SECURE || "false") === "true",
          requireTLS: true,
          auth: { user: cred.appUserEmail, pass },
          tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
          pool: true,
          maxConnections: 5,
          maxMessages: 100,
        };

        sender = cred.appUserEmail;
        const versionTs = cred.updatedAt ? new Date(cred.updatedAt).getTime() : 0;
        cacheKey = `user_${cred._id}_${cred.appUserEmail}_${versionTs}`;
        claimed._displayName = cred.appName;
      }

      const transporter = getTransporter(cfg, cacheKey);
      const isBulk = claimed.meta?.bulk === true || claimed.meta?.marketing === true;
      const deliverability = analyzeDeliverability({
        to: claimed.to,
        subject: claimed.subject,
        html: claimed.html,
        text: claimed.text,
      });
      const message = buildDeliverableMessage({
        authenticatedEmail: sender,
        displayName: claimed._displayName || (isSystemEmail ? "SMTPLite" : ""),
        requestedFrom: claimed.from,
        to: claimed.to,
        subject: claimed.subject,
        html: claimed.html,
        text: claimed.text,
        replyTo: claimed.from || sender,
        unsubscribeMailto: isBulk ? sender : undefined,
        bulk: isBulk,
        transactional: !isBulk,
        contentLanguage: claimed.meta?.contentLanguage || "en",
      });

      await transporter.sendMail({
        ...message,
        // Keep a slow provider from occupying a worker forever.
        timeout: Number(env.SMTP_SEND_TIMEOUT_MS || 45000),
      });

      if (deliverability.warnings.length) {
        writeSystemLog({
          level: deliverability.level === "high" ? "warn" : "info",
          category: "deliverability",
          message: `Deliverability score ${deliverability.score} for ${claimed._id}`,
          service: "smtp-service-server",
          meta: {
            emailId: String(claimed._id),
            score: deliverability.score,
            level: deliverability.level,
            warnings: deliverability.warnings,
          },
        }).catch(() => {});
      }

      const r = await Email.updateOne(
        { _id: claimed._id, status: "sending", processingBy: WORKER_ID },
        {
          $set: { status: "sent", lastError: "", nextAttemptAt: null },
          $inc: { attempts: 1 },
          $push: { events: { status: "sent", at: new Date() } },
          $unset: { processingBy: 1, claimedAt: 1 },
        },
      );

      if (r.modifiedCount === 0) {
        await Email.updateOne(
          { _id: claimed._id, status: "sending" },
          {
            $set: { status: "sent", lastError: "", nextAttemptAt: null },
            $inc: { attempts: 1 },
            $push: { events: { status: "sent", at: new Date() } },
            $unset: { processingBy: 1, claimedAt: 1 },
          },
        );
      }

      emitEmailEvent(claimed._id.toString(), "sent");
      writeSystemLog({
        level: "info",
        category: "email",
        message: `Email sent ${claimed._id}`,
        service: "smtp-service-server",
        meta: {
          emailId: String(claimed._id),
          from: sender,
          to: claimed.to,
          user: claimed.user ? String(claimed.user) : null,
          isSystem: Boolean(claimed.isSystem),
        },
      }).catch(() => {});
    } catch (e) {
      const msg = e?.message || "Unknown email send error";
      const delay = Math.min(
        30000 * Math.pow(2, claimed.attempts || 0),
        300000,
      );

      const r = await Email.updateOne(
        { _id: claimed._id, status: "sending", processingBy: WORKER_ID },
        {
          $set: {
            status: "failed",
            lastError: msg,
            nextAttemptAt: new Date(Date.now() + delay),
          },
          $inc: { attempts: 1 },
          $push: { events: { status: "failed", at: new Date(), error: msg } },
          $unset: { processingBy: 1, claimedAt: 1 },
        },
      );

      if (r.modifiedCount === 0) {
        await Email.updateOne(
          { _id: claimed._id, status: "sending" },
          {
            $set: {
              status: "failed",
              lastError: msg,
              nextAttemptAt: new Date(Date.now() + delay),
            },
            $inc: { attempts: 1 },
            $push: { events: { status: "failed", at: new Date(), error: msg } },
            $unset: { processingBy: 1, claimedAt: 1 },
          },
        );
      }

      emitEmailEvent(claimed._id.toString(), {
        status: "failed",
        error: msg,
      });

      error(`Worker ${WORKER_ID}: fail ${claimed._id} → ${msg}`);
      writeSystemLog({
        level: "error",
        category: "email",
        message: `Email failed ${claimed._id}: ${msg}`,
        service: "smtp-service-server",
        meta: {
          emailId: String(claimed._id),
          to: claimed.to,
          user: claimed.user ? String(claimed.user) : null,
          attempts: (claimed.attempts || 0) + 1,
        },
      }).catch(() => {});
    }
  }

  async function tick({ limit } = {}) {
    const take = Number(limit || BATCH_SIZE);
    const claimedBatch = [];

    for (let i = 0; i < take; i++) {
      const c = await claimNext();
      if (!c) break;
      claimedBatch.push(c);
    }

    if (!claimedBatch.length) {
      return { processed: 0 };
    }

    const chunks = [];
    for (let i = 0; i < claimedBatch.length; i += MAX_PARALLEL)
      chunks.push(claimedBatch.slice(i, i + MAX_PARALLEL));

    for (const chunk of chunks)
      await Promise.allSettled(chunk.map((e) => processClaimed(e)));

    return { processed: claimedBatch.length };
  }

  return { tick, id: WORKER_ID };
}

export function getWorker() {
  if (!globalThis.__emailWorker)
    globalThis.__emailWorker = createWorker(process.env);
  return globalThis.__emailWorker;
}
