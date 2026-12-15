import express from "express";
import Email from "../models/Email.js";
import { apiKeyAuth } from "../middleware/apiKeyAuth.js";
import { internalSecretAuth } from "../middleware/internalSecretAuth.js";
import { getWorker } from "../workers/worker.js";
import EmailTemplate from "../models/EmailTemplate.js";
import { renderDbTemplate } from "../utils/renderDbTemplate.js";
import { abuseGuard } from "../security/abuseEngine.js";
import { writeSystemLog } from "../utils/systemLog.js";
import { isEmailDeliveryEnabled } from "../utils/emailDeliveryPolicy.js";
import { searchArchiveRecords } from "../services/dataArchive.js";

const router = express.Router();

function wakeWorker() {
  try {
    setImmediate(() => {
      getWorker()
        .tick()
        .catch(() => {});
    });
  } catch {}
}

router.post("/send", abuseGuard, async (req, res) => {
  try {
    const isInternal = internalSecretAuth(req);

    if (isInternal) {
      req.fromEmail = process.env.SMTP_RELAY_USER;
      req.fromUserId = null;
      req.appCredential = null;
      req.isSystem = true;
    } else {
      await new Promise((resolve, reject) => {
        apiKeyAuth(req, res, (err) => (err ? reject(err) : resolve()));
      });
      if (res.headersSent) return;
      req.isSystem = false;
    }

    let { to, subject, text, html, meta, templateId, variables, type } = req.body;

    const from = req.fromEmail;
    const user = req.fromUserId;

    if (!from || !to) {
      return res.status(400).json({ error: "from and to required" });
    }

    const emailType = req.isSystem
      ? String(type || "system-other")
      : "user-api";
    const deliveryEnabled = await isEmailDeliveryEnabled({
      isSystem: req.isSystem,
      type: emailType,
    });
    if (!deliveryEnabled) {
      return res.status(423).json({
        error: "Email delivery is disabled by an administrator",
        code: "EMAIL_DELIVERY_DISABLED",
        type: emailType,
      });
    }

    if (templateId) {
      const tpl = await EmailTemplate.findOne({
        templateId,
        status: "active",
      }).lean();

      if (!tpl) {
        return res.status(400).json({ error: "Template not found" });
      }

      const rendered = renderDbTemplate(tpl, variables);
      subject = subject || rendered.subject;
      html = rendered.html;
    }

    const email = await Email.create({
      from,
      to,
      subject,
      text,
      html,
      type: emailType,
      appCredential: req.appCredential?._id || null,
      meta: {
        ...(meta || {}),
        ...(templateId ? { templateId } : {}),
        ...(req.apiKey
          ? {
              apiKeyId: req.apiKey._id.toString(),
              apiKeyName: req.apiKey.name || "Unnamed key",
            }
          : {}),
        ...(req.appCredential
          ? {
              appCredentialId: req.appCredential._id.toString(),
              appName: req.appCredential.appName,
              appUserEmail: req.appCredential.appUserEmail,
            }
          : {}),
        queuedAt: new Date().toISOString(),
      },
      events: [{ status: "queued", at: new Date() }],
      user,
      isSystem: req.isSystem,
    });

    wakeWorker();

    writeSystemLog({
      level: "info",
      category: "email",
      message: `Email queued ${email._id}`,
      requestId: req.requestId || "",
      path: req.originalUrl,
      method: req.method,
      meta: {
        emailId: String(email._id),
        to: email.to,
        from: email.from,
        user: email.user ? String(email.user) : null,
        isSystem: Boolean(email.isSystem),
      },
    }).catch(() => {});

    return res.status(201).json({ success: true, id: email._id });
  } catch (err) {
    console.error(err);
    writeSystemLog({
      level: "error",
      category: "error",
      message: err.message || "Failed to queue email",
      stack: err.stack || "",
      path: req.originalUrl,
      method: req.method,
    }).catch(() => {});
    return res.status(500).json({ error: "Failed to queue email" });
  }
});

async function requireEmailAccess(req, res) {
  if (internalSecretAuth(req)) return true;
  await new Promise((resolve, reject) => {
    apiKeyAuth(req, res, (err) => (err ? reject(err) : resolve()));
  });
  return !res.headersSent;
}

router.get("/status/:id", async (req, res) => {
  try {
    const allowed = await requireEmailAccess(req, res);
    if (!allowed) return;
    res.set("Cache-Control", "no-store");
    let e = await Email.findById(req.params.id).lean();
    if (!e && req.query.includeArchive === "true") {
      const archived = await searchArchiveRecords({
        dataset: "service_emails",
        id: req.params.id,
        userId: req.fromUserId || undefined,
        limit: 1,
      });
      e = archived.items?.[0] || null;
    }
    if (!e) return res.status(404).json({ error: "not found" });
    if (!req.isSystem && req.fromUserId && e.user && String(e.user) !== String(req.fromUserId) && !internalSecretAuth(req)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    return res.json(e);
  } catch {
    return res.status(500).json({ error: "server error" });
  }
});

router.get("/status", async (req, res) => {
  try {
    const allowed = await requireEmailAccess(req, res);
    if (!allowed) return;
    const query = req.fromUserId ? { user: req.fromUserId } : { from: req.query.email };
    const emails = await Email.find(query).sort({ createdAt: -1 }).limit(100).lean();
    if (req.query.includeArchive === "true") {
      const archived = await searchArchiveRecords({
        dataset: "service_emails",
        userId: req.fromUserId || undefined,
        sender: req.fromUserId ? undefined : req.query.email,
        limit: 100,
      });
      emails.push(...archived.items);
      emails.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      emails.splice(100);
    }
    if (!emails || emails.length === 0) {
      return res.status(404).json({ error: "No emails found for this address" });
    }
    return res.json(emails);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/emails", async (req, res) => {
  try {
    if (!internalSecretAuth(req)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const limit = parseInt(req.query.limit, 10) || 50;
    const emails = await Email.find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .select(
        "_id from to subject status attempts lastError createdAt updatedAt"
      );
    return res.json({ success: true, emails });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch logs" });
  }
});

export default router;
