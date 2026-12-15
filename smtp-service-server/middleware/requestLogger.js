import { writeSystemLog } from "../utils/systemLog.js";
import { clientIp } from "./security.js";

export function requestLogger(req, res, next) {
  const started = Date.now();
  res.on("finish", () => {
    if (req.method === "OPTIONS") return;
    const durationMs = Date.now() - started;
    const statusCode = res.statusCode;
    const level = statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "info";
    writeSystemLog({
      level,
      category: statusCode >= 500 ? "error" : "request",
      message: `${req.method} ${req.originalUrl} ${statusCode}`,
      requestId: req.requestId || "",
      method: req.method,
      path: req.originalUrl,
      statusCode,
      durationMs,
      ip: clientIp(req),
      userAgent: req.headers["user-agent"] || "",
      service: "smtp-service-server",
      meta: { abuse: req.abuseResult || null },
    }).catch(() => {});
  });
  next();
}
