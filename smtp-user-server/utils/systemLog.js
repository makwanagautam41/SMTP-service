import SystemLog from "../models/SystemLog.js";

export async function writeSystemLog(entry = {}) {
  try {
    await SystemLog.create({
      timestamp: entry.timestamp || new Date(),
      level: entry.level || "info",
      category: entry.category || "system",
      message: String(entry.message || "").slice(0, 4000),
      details: entry.details ?? null,
      stack: entry.stack ? String(entry.stack).slice(0, 8000) : "",
      requestId: entry.requestId || "",
      method: entry.method || "",
      path: entry.path || "",
      statusCode: entry.statusCode ?? null,
      durationMs: entry.durationMs ?? null,
      ip: entry.ip || "",
      userAgent: entry.userAgent || "",
      userId: entry.userId || "",
      userEmail: entry.userEmail || "",
      service: entry.service || "smtp-user-server",
      meta: entry.meta || {},
    });
  } catch (err) {
    console.error("[system-log]", err.message);
  }
}

export function captureError(err, req, extra = {}) {
  return writeSystemLog({
    level: extra.level || "error",
    category: extra.category || "error",
    message: err?.message || String(err),
    stack: err?.stack || "",
    requestId: req?.requestId || "",
    method: req?.method || "",
    path: req?.originalUrl || req?.path || "",
    ip: req?.ip || "",
    userAgent: req?.headers?.["user-agent"] || "",
    userId: req?.user?._id ? String(req.user._id) : "",
    userEmail: req?.user?.email || "",
    service: extra.service || "smtp-user-server",
    details: extra.details || null,
    meta: extra.meta || {},
  });
}
