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
      service: entry.service || "smtp-service-server",
      meta: entry.meta || {},
    });
  } catch (err) {
    console.error("[system-log]", err.message);
  }
}
