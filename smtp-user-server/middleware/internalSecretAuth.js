import crypto from "crypto";

export function internalSecretAuth(req) {
  const secret = req.headers["x-internal-secret"];
  const expected = process.env.INTERNAL_SERVER_SECRET;
  if (!secret || !expected) return false;
  const a = Buffer.from(String(secret));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function requireInternalSecret(req, res, next) {
  if (!internalSecretAuth(req)) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  return next();
}
