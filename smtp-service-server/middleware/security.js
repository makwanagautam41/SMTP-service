import crypto from "crypto";
import { redisIncr, redisGet, redisSet } from "../utils/redis.js";
import { writeSystemLog } from "../utils/systemLog.js";

const SCANNER_UA =
  /(sqlmap|nikto|nmap|masscan|zgrab|dirbuster|gobuster|wpscan|acunetix|nessus|openvas|havij|libwww-perl)/i;

// Server-side API clients are expected. They must not be throttled like crawlers.
const API_CLIENT_UA =
  /(axios|node-fetch|undici|node\.js|python-requests|python-urllib|httpx|go-http-client|okhttp|curl\/|wget\/|postmanruntime|insomnia|apache-httpclient|java\/|guzzle|reqwest|google-api-nodejs-client|firebase)/i;

const BOT_UA =
  /(bot|crawler|spider|scrapy|httpclient|phantomjs|headless|selenium|puppeteer|playwright)/i;

const IP_RATE_LIMIT = Number(process.env.EMAIL_IP_RATE_LIMIT || 1200);
const BURST_RATE_LIMIT = Number(process.env.EMAIL_BURST_RATE_LIMIT || 240);
const KEY_RATE_LIMIT = Number(process.env.EMAIL_KEY_RATE_LIMIT || 3000);
const STATUS_RATE_LIMIT = Number(process.env.EMAIL_STATUS_RATE_LIMIT || 300);

export function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()"
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  if (req.secure || req.headers["x-forwarded-proto"] === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  res.removeHeader("X-Powered-By");
  next();
}

export function requestId(req, res, next) {
  req.requestId = req.headers["x-request-id"] || crypto.randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
}

export function clientIp(req) {
  return (
    req.headers["x-forwarded-for"]?.toString().split(",")[0].trim() ||
    req.ip ||
    req.socket?.remoteAddress ||
    "unknown"
  );
}

function isKnownApiClient(ua) {
  return API_CLIENT_UA.test(String(ua || ""));
}

export async function blockBannedClients(req, res, next) {
  try {
    const ip = clientIp(req);
    const banned = await redisGet(`ban:ip:${ip}`);
    if (banned) {
      writeSystemLog({
        level: "warn",
        category: "security",
        message: "Blocked banned client",
        ip,
        userAgent: req.headers["user-agent"] || "",
        path: req.originalUrl,
        method: req.method,
        requestId: req.requestId,
        meta: { banReason: banned },
      }).catch(() => {});
      return res.status(403).json({ error: "Access denied" });
    }
    return next();
  } catch {
    return next();
  }
}

export async function inspectUserAgent(req, res, next) {
  const ua = String(req.headers["user-agent"] || "").trim();
  const ip = clientIp(req);

  if (!isKnownApiClient(ua) && SCANNER_UA.test(ua)) {
    await redisSet(`ban:ip:${ip}`, "scanner", 30 * 60 * 1000);
    writeSystemLog({
      level: "warn",
      category: "security",
      message: "Scanner user-agent blocked",
      ip,
      userAgent: ua,
      path: req.originalUrl,
      method: req.method,
      requestId: req.requestId,
    }).catch(() => {});
    return res.status(403).json({ error: "Access denied" });
  }

  req.clientFingerprint = {
    ip,
    ua,
    isBot: !isKnownApiClient(ua) && BOT_UA.test(ua),
    isKnownApiClient: isKnownApiClient(ua),
    missingUa: !ua,
  };
  return next();
}

export function createRedisLimiter({
  windowMs,
  max,
  prefix,
  keyFn,
  message,
  skip,
  banAfter,
}) {
  return async (req, res, next) => {
    if (req.method === "OPTIONS" || skip?.(req)) return next();
    try {
      const ip = clientIp(req);
      const key = `${prefix}:${keyFn ? keyFn(req) : ip}`;
      const { count, ttlMs } = await redisIncr(key, windowMs);
      res.setHeader("RateLimit-Limit", String(max));
      res.setHeader("RateLimit-Remaining", String(Math.max(max - count, 0)));
      res.setHeader("RateLimit-Reset", String(Math.ceil(ttlMs / 1000)));
      if (count > max) {
        if (banAfter && count > banAfter) {
          await redisSet(`ban:ip:${ip}`, `rate-limit:${prefix}`, 15 * 60 * 1000);
        }
        writeSystemLog({
          level: "warn",
          category: "security",
          message: `Rate limit exceeded (${prefix})`,
          ip,
          userAgent: req.headers["user-agent"] || "",
          path: req.originalUrl,
          method: req.method,
          requestId: req.requestId,
          meta: { count, max, prefix },
        }).catch(() => {});
        return res.status(429).json(message || { error: "Too many requests" });
      }
      return next();
    } catch {
      return next();
    }
  };
}

export const apiIpLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: IP_RATE_LIMIT,
  prefix: "rl:ip",
  message: { error: "Too many requests from this address" },
});

export const apiUaLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: IP_RATE_LIMIT,
  prefix: "rl:ua",
  keyFn: (req) =>
    crypto
      .createHash("sha256")
      .update(`${clientIp(req)}:${req.headers["user-agent"] || "none"}`)
      .digest("hex")
      .slice(0, 24),
  message: { error: "Too many requests for this client" },
});

export const apiKeyLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: KEY_RATE_LIMIT,
  prefix: "rl:key",
  keyFn: (req) =>
    crypto
      .createHash("sha256")
      .update(
        String(req.headers["x-api-key"] || req.query?.apiKey || clientIp(req))
      )
      .digest("hex")
      .slice(0, 24),
  message: { error: "API key request burst detected, retry shortly" },
});

export const botLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: BURST_RATE_LIMIT,
  prefix: "rl:bot",
  skip: (req) =>
    req.clientFingerprint?.isKnownApiClient ||
    (!req.clientFingerprint?.isBot && !req.clientFingerprint?.missingUa),
  message: { error: "Automated traffic is limited" },
});

export const statusLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: STATUS_RATE_LIMIT,
  prefix: "rl:status",
  message: { error: "Too many status requests" },
});

export const authFailureLimiter = createRedisLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  prefix: "rl:authfail",
  banAfter: 80,
  message: { error: "Too many failed authentication attempts" },
});
