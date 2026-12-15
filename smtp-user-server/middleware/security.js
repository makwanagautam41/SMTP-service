import crypto from "crypto";
import { redisIncr, redisGet, redisSet } from "../utils/redis.js";
import { writeSystemLog } from "../utils/systemLog.js";

const SCANNER_UA =
  /(sqlmap|nikto|nmap|masscan|zgrab|dirbuster|gobuster|wpscan|acunetix|nessus|openvas|havij|libwww-perl)/i;

const API_CLIENT_UA =
  /(axios|node-fetch|undici|node\.js|python-requests|python-urllib|httpx|go-http-client|okhttp|curl\/|wget\/|postmanruntime|insomnia|apache-httpclient|java\/|guzzle|reqwest)/i;

const BOT_UA =
  /(bot|crawler|spider|scrapy|httpclient|phantomjs|headless|selenium|puppeteer|playwright)/i;

export const configuredOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const STATIC_ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://smtplite.vercel.app",
  ...configuredOrigins,
]);

export function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, "");
  if (STATIC_ALLOWED_ORIGINS.has(normalized)) return true;
  if (/^https:\/\/smtplite(-[a-z0-9-]+)?\.vercel\.app$/i.test(normalized)) return true;
  return false;
}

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
      return res.status(403).json({ success: false, message: "Access denied" });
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
    return res.status(403).json({ success: false, message: "Access denied" });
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

/**
 * Strip Mongo operators, prototype-pollution keys, and null bytes before any
 * controller can pass user input into a query or template.
 */
export function sanitizeRequest(req, _res, next) {
  const clean = (value, depth = 0) => {
    if (depth > 12) return undefined;
    if (Array.isArray(value)) {
      return value.map((item) => clean(item, depth + 1));
    }
    if (value && typeof value === "object") {
      const out = {};
      for (const [key, item] of Object.entries(value)) {
        if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor" || key === "prototype") {
          continue;
        }
        out[key] = clean(item, depth + 1);
      }
      return out;
    }
    if (typeof value === "string") {
      return value.replace(/\u0000/g, "");
    }
    return value;
  };

  if (req.body && typeof req.body === "object") req.body = clean(req.body);
  if (req.params && typeof req.params === "object") req.params = clean(req.params);
  return next();
}

/**
 * Cookie-authenticated state-changing requests must come from an allowed
 * origin. Bearer-token requests are immune to CSRF and pass through.
 */
export function csrfGuard(req, res, next) {
  const mutating = !["GET", "HEAD", "OPTIONS"].includes(req.method);
  if (!mutating) return next();
  if (req.headers.authorization?.startsWith("Bearer ")) return next();
  const hasCookie = Boolean(req.cookies?.token || req.cookies?.console_token);
  if (!hasCookie) return next();

  const origin = req.headers.origin || "";
  const referer = req.headers.referer || "";
  let refererOrigin = "";
  try {
    refererOrigin = referer ? new URL(referer).origin : "";
  } catch {}
  const source = origin || refererOrigin;
  if (source && isOriginAllowed(source)) return next();

  writeSystemLog({
    level: "warn",
    category: "security",
    message: "Blocked cross-site request with cookie credentials",
    ip: clientIp(req),
    userAgent: req.headers["user-agent"] || "",
    path: req.originalUrl,
    method: req.method,
    requestId: req.requestId,
    meta: { origin, referer },
  }).catch(() => {});

  return res.status(403).json({ success: false, message: "Request origin rejected" });
}

export function createRedisLimiter({ windowMs, max, prefix, keyFn, message, skip, banAfter }) {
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
        return res.status(429).json(message || { success: false, message: "Too many requests" });
      }
      return next();
    } catch {
      return next();
    }
  };
}

export async function recordLoginFailure(req) {
  const ip = clientIp(req);
  const { count } = await redisIncr(`authfail:ip:${ip}`, 15 * 60 * 1000);
  if (count >= 30) {
    await redisSet(`ban:ip:${ip}`, "auth-failure", 30 * 60 * 1000);
  }
  return count;
}

export const apiIpLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.USER_API_IP_RATE_LIMIT || 300),
  prefix: "user:rl:ip",
  message: { success: false, message: "Too many requests from this address" },
});

export const apiUaLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.USER_API_UA_RATE_LIMIT || 400),
  prefix: "user:rl:ua",
  keyFn: (req) =>
    crypto
      .createHash("sha256")
      .update(`${clientIp(req)}:${req.headers["user-agent"] || "none"}`)
      .digest("hex")
      .slice(0, 24),
  message: { success: false, message: "Too many requests for this client" },
});

export const botLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.USER_API_BOT_RATE_LIMIT || 30),
  prefix: "user:rl:bot",
  skip: (req) =>
    req.clientFingerprint?.isKnownApiClient ||
    (!req.clientFingerprint?.isBot && !req.clientFingerprint?.missingUa),
  message: { success: false, message: "Automated traffic is limited" },
});

export const authBurstLimiter = createRedisLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.USER_AUTH_RATE_LIMIT || 20),
  prefix: "user:rl:auth",
  banAfter: 45,
  message: { success: false, message: "Too many authentication attempts, please try again later" },
});

export const contactLimiter = createRedisLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.USER_CONTACT_RATE_LIMIT || 6),
  prefix: "user:rl:contact",
  banAfter: 18,
  message: { success: false, message: "Too many contact requests, please try again later" },
});

export const otpLimiter = createRedisLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.USER_OTP_RATE_LIMIT || 8),
  prefix: "user:rl:otp",
  message: { success: false, message: "Too many verification code requests. Please wait before trying again." },
});

export const consoleAuthLimiter = createRedisLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.USER_CONSOLE_AUTH_RATE_LIMIT || 10),
  prefix: "user:rl:console-auth",
  banAfter: 30,
  message: { success: false, message: "Too many console authentication attempts" },
});

export const consoleApiLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.USER_CONSOLE_API_RATE_LIMIT || 240),
  prefix: "user:rl:console",
  message: { success: false, message: "Console request limit reached" },
});

export const userActionLimiter = createRedisLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.USER_ACTION_RATE_LIMIT || 60),
  prefix: "user:rl:action",
  message: { success: false, message: "Too many write requests" },
});
