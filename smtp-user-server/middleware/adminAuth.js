import crypto from "crypto";
import User from "../models/User.js";
import AdminSession from "../models/AdminSession.js";

export const CONSOLE_ROLES = ["employee", "admin", "administrative"];
export const CONSOLE_IDLE_MS = Number(process.env.CONSOLE_IDLE_MS || 5 * 60 * 1000);
export const CONSOLE_ABSOLUTE_MS = Number(
  process.env.CONSOLE_ABSOLUTE_MS || 15 * 60 * 1000
);
export const CONSOLE_OTP_TTL_MS = Number(
  process.env.CONSOLE_OTP_TTL_MS || 5 * 60 * 1000
);

export function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function roleAtLeast(role, minimum) {
  const order = { user: 0, employee: 1, admin: 2, administrative: 3 };
  return (order[role] || 0) >= (order[minimum] || 0);
}

export function isConsoleUser(user) {
  return Boolean(user?.adminAccess && CONSOLE_ROLES.includes(user?.role));
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.consoleUser || !roles.includes(req.consoleUser.role)) {
      return res.status(403).json({ success: false, message: "Insufficient administrative role" });
    }
    return next();
  };
}

export function requireMinRole(minimum) {
  return (req, res, next) => {
    if (!req.consoleUser || !roleAtLeast(req.consoleUser.role, minimum)) {
      return res.status(403).json({ success: false, message: "Insufficient administrative role" });
    }
    return next();
  };
}

export function consoleCookieOptions(req) {
  const isHttps =
    req.secure ||
    req.headers["x-forwarded-proto"] === "https" ||
    Boolean(process.env.VERCEL);
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
    path: "/",
    // Deliberately no maxAge/expires: closing the browser drops the cookie.
  };
}

export const protectConsole = async (req, res, next) => {
  try {
    const raw = req.cookies.console_token || req.headers["x-console-token"];
    if (!raw) {
      return res.status(401).json({ success: false, message: "Console session required" });
    }

    const session = await AdminSession.findOne({
      tokenHash: hashToken(raw),
      revokedAt: null,
    });

    if (!session) {
      return res.status(401).json({ success: false, message: "Console session expired" });
    }

    const now = Date.now();
    if (session.expiresAt.getTime() <= now || session.absoluteExpiresAt.getTime() <= now) {
      session.revokedAt = new Date();
      await session.save();
      return res.status(401).json({ success: false, message: "Console session expired" });
    }

    const user = await User.findById(session.user);
    if (!user || !isConsoleUser(user)) {
      session.revokedAt = new Date();
      await session.save();
      return res.status(403).json({ success: false, message: "Console access revoked" });
    }

    session.lastSeenAt = new Date();
    session.expiresAt = new Date(Math.min(now + CONSOLE_IDLE_MS, session.absoluteExpiresAt.getTime()));
    await session.save();

    req.consoleUser = user;
    req.consoleSession = session;
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid console session" });
  }
};
