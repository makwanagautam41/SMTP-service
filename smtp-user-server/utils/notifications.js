import User from "../models/User.js";
import { sendEmail } from "./email.util.js";
import { escapeHtml } from "./escapeHtml.js";
import { writeSystemLog } from "./systemLog.js";

function parseAddresses(value) {
  return String(value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
}

export async function getAdministrativeRecipients() {
  const configured = parseAddresses(process.env.ADMIN_ALERT_EMAILS);
  const users = await User.find({
    adminAccess: true,
    role: { $in: ["admin", "administrative"] },
    isVerified: true,
  })
    .select("email")
    .lean()
    .catch(() => []);

  return [...new Set([...configured, ...users.map((user) => user.email)])];
}

export async function notifyAdministrators({ subject, html, text, meta = {} }) {
  try {
    const recipients = await getAdministrativeRecipients();
    if (!recipients.length) {
      await writeSystemLog({
        level: "warn",
        category: "support",
        message: "Administrator alert skipped: no verified admin recipients",
        meta,
      });
      return { sent: false, recipients: [] };
    }

    const results = await Promise.allSettled(
      recipients.map((to) =>
        sendEmail(
          {
            to,
            subject,
            html,
            text,
            type: "admin-alert",
            meta,
            from: process.env.SMTPLITE_RELAY_USER || undefined,
          },
          { waitForStatus: false, timeoutMs: Number(process.env.SMTPLITE_SUPPORT_TIMEOUT_MS || 4000) }
        )
      )
    );

    const failed = results.filter((result) => result.status === "rejected").length;
    await writeSystemLog({
      level: failed ? "warn" : "info",
      category: "support",
      message: `Administrator alert dispatched to ${recipients.length} recipient(s)`,
      meta: { ...meta, failed },
    });
    return { sent: true, recipients };
  } catch (err) {
    await writeSystemLog({
      level: "error",
      category: "support",
      message: `Administrator alert failed: ${err.message}`,
      stack: err.stack || "",
      meta,
    });
    return { sent: false, recipients: [] };
  }
}

export async function sendTicketAcknowledgment(ticket) {
  try {
    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;padding:24px;color:#111;">
        <div style="max-width:600px;margin:auto;background:#ffffff;border:1px solid #eaeaea;border-radius:10px;overflow:hidden">
          <div style="background:#0a0a0a;color:#ffffff;padding:16px 20px;font-weight:600">SMTPLite Support</div>
          <div style="padding:22px 20px;line-height:1.6">
            <p>Hello ${escapeHtml(ticket.name)},</p>
            <p>We received your support request <strong>${escapeHtml(ticket.ticketNumber)}</strong>.</p>
            <p style="padding:12px 14px;background:#f4f4f5;border:1px solid #e4e4e7;border-radius:8px;margin:16px 0">
              <strong>${escapeHtml(ticket.subject)}</strong><br />
              <span style="color:#525252">${escapeHtml(String(ticket.message).slice(0, 800))}</span>
            </p>
            <p>Our team will review it and reply as soon as possible. You can follow the status from your Support page.</p>
            <p style="font-size:13px;color:#525252">Priority: ${escapeHtml(ticket.priority)} · Category: ${escapeHtml(ticket.category)}</p>
          </div>
        </div>
      </div>
    `;
    await sendEmail(
      {
        to: ticket.email,
        subject: `[${ticket.ticketNumber}] We received your request`,
        html,
        type: "support-acknowledgment",
        meta: { ticketId: String(ticket._id), ticketNumber: ticket.ticketNumber },
        from: process.env.SMTPLITE_RELAY_USER || undefined,
      },
      { waitForStatus: false, timeoutMs: Number(process.env.SMTPLITE_SUPPORT_TIMEOUT_MS || 4000) }
    );
  } catch (err) {
    await writeSystemLog({
      level: "warn",
      category: "support",
      message: `Support acknowledgment failed: ${err.message}`,
      meta: { ticketId: String(ticket._id) },
    });
  }
}
