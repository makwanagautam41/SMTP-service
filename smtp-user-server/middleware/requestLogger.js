import { writeSystemLog } from "../utils/systemLog.js";
import { clientIp } from "./security.js";

export function requestLogger(req, res, next) {
  const started = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - started;
    const statusCode = res.statusCode;
    const level = statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "info";
    if (req.method === "OPTIONS") return;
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
      userId: req.user?._id ? String(req.user._id) : "",
      userEmail: req.user?.email || "",
      service: "smtp-user-server",
    }).catch(() => {});
  });
  next();
}
