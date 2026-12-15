import jwt from "jsonwebtoken";
import User from "../models/User.js";

export function extractBearerToken(req) {
  const header = String(req.headers.authorization || "");
  if (header.toLowerCase().startsWith("bearer ")) {
    return header.slice(7).trim();
  }
  return "";
}

export function getAuthToken(req) {
  return extractBearerToken(req) || req.cookies?.token || "";
}

export async function resolveRequestUser(req) {
  const token = getAuthToken(req);
  if (!token) return null;
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  return User.findById(decoded.id);
}

export const protect = async (req, res, next) => {
  try {
    const user = await resolveRequestUser(req);
    if (!user) {
      return res.status(401).json({ message: "Not authorized, no token" });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

/**
 * Attach req.user when a valid session exists, but allow anonymous callers.
 * Used by the public contact endpoint so authenticated users get linked tickets.
 */
export const optionalAuth = async (req, _res, next) => {
  try {
    const user = await resolveRequestUser(req);
    if (user) req.user = user;
  } catch {
    // Anonymous access is valid.
  }
  return next();
};
