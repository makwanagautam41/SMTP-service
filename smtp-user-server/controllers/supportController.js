import mongoose from "mongoose";
import crypto from "crypto";
import SupportTicket from "../models/SupportTicket.js";
import Incident from "../models/Incident.js";
import Email from "../models/Email.js";
import SystemLog from "../models/SystemLog.js";
import { writeSystemLog } from "../utils/systemLog.js";
import { escapeHtml } from "../utils/escapeHtml.js";
import {
  notifyAdministrators,
  sendTicketAcknowledgment,
} from "../utils/notifications.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CATEGORIES = ["general", "delivery", "account", "billing", "security", "bug", "urgent"];

function ticketNumber() {
  const stamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `TKT-${stamp}-${random}`;
}

function clean(value, max = 5000) {
  return String(value || "").trim().slice(0, max);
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

    if (!name || !EMAIL_PATTERN.test(email) || !subject || message.length < 10) {
      return res.status(400).json({
        success: false,
        message: "Name, email, subject, and a message of at least 10 characters are required",
      });
    }

    let priority = urgent ? "critical" : "normal";
    if (!urgent && category === "delivery") priority = "high";
    if (!urgent && category === "billing") priority = "high";

    const ticket = await SupportTicket.create({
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
    });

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

      await notifyAdministrators({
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
      await notifyAdministrators({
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

    await sendTicketAcknowledgment(ticket);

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
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
    const filter = {
      $or: [{ user: req.user._id }, { email: req.user.email }],
    };
    if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
    const [items, total] = await Promise.all([
      SupportTicket.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      SupportTicket.countDocuments(filter),
    ]);
    return res.json({
      success: true,
      items: items.map(publicTicket),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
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

    const ticket = await SupportTicket.findOne({
      _id: req.params.id,
      $or: [{ user: req.user._id }, { email: req.user.email }],
    });
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    if (ticket.status === "closed") {
      return res.status(409).json({ success: false, message: "This ticket is closed" });
    }

    ticket.notes.push({
      author: req.user._id,
      authorEmail: req.user.email,
      authorRole: req.user.role,
      body,
      internal: false,
      createdAt: new Date(),
    });
    if (ticket.status === "resolved") ticket.status = "open";
    else ticket.status = "waiting";
    await ticket.save();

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
