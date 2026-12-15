import crypto from "crypto";
import { redisIncr, redisGet, redisSet } from "../utils/redis.js";
import { writeSystemLog } from "../utils/systemLog.js";
import { clientIp } from "../middleware/security.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CRLF = /[\r\n]|%0d|%0a/i;

function scorePayload(body = {}) {
  const reasons = [];
  let score = 0;
  const to = String(body.to || "");
  const subject = String(body.subject || "");
  const html = String(body.html || "");
  const text = String(body.text || "");
  const from = String(body.from || "");

  if (CRLF.test(to) || CRLF.test(subject) || CRLF.test(from) || CRLF.test(body.replyTo || "")) {
    score += 100;
    reasons.push("header_injection");
  }

  const recipients = to.split(",").map((v) => v.trim()).filter(Boolean);
  if (!recipients.length || recipients.some((addr) => !EMAIL_PATTERN.test(addr.replace(/^.*<([^>]+)>.*$/, "$1")))) {
    score += 35;
    reasons.push("invalid_recipient");
  }
  if (recipients.length > 25) {
    score += 40;
    reasons.push("recipient_burst");
  }

  const size = html.length + text.length + subject.length;
  if (size > 350_000) {
    score += 70;
    reasons.push("oversized_payload");
  }

  const tagCount = (html.match(/</g) || []).length;
  if (tagCount > 4000) {
    score += 45;
    reasons.push("html_complexity");
  }

  if (/<script[\s>]/i.test(html) || /javascript:/i.test(html) || /on\w+\s*=/i.test(html)) {
    score += 50;
    reasons.push("active_content");
  }

  if (/(.)\1{400,}/.test(html) || /(.)\1{400,}/.test(text)) {
    score += 30;
    reasons.push("repetitive_payload");
  }

  const links = html.match(/https?:\/\/[^\s"'<>]+/gi) || [];
  if (links.length > 40) {
    score += 25;
    reasons.push("link_density");
  }
  if (links.some((url) => /(bit\.ly|tinyurl\.com|goo\.gl|t\.co)\//i.test(url))) {
    score += 15;
    reasons.push("shortened_links");
  }

  if (subject.length > 180) {
    score += 10;
    reasons.push("long_subject");
  }

  return { score, reasons, recipients: recipients.length, size };
}

function payloadFingerprint(body = {}) {
  return crypto
    .createHash("sha256")
    .update(`${body.to || ""}|${body.subject || ""}|${String(body.html || "").slice(0, 500)}`)
    .digest("hex")
    .slice(0, 20);
}

/**
 * Abuse engine for the email API.
 * Legitimate send volume is not hard-capped. Requests are scored for attack
 * signatures, replay floods, and credential abuse, then allowed, delayed, or blocked.
 */
export async function evaluateEmailAbuse(req) {
  const ip = clientIp(req);
  const apiKey = String(req.headers["x-api-key"] || req.query?.apiKey || "anonymous");
  const keyHash = crypto.createHash("sha256").update(apiKey).digest("hex").slice(0, 16);
  const analysis = scorePayload(req.body || {});
  let score = analysis.score;
  const reasons = [...analysis.reasons];

  const replay = await redisIncr(`abuse:replay:${keyHash}:${payloadFingerprint(req.body)}`, 20_000);
  if (replay.count > 12) {
    score += 35;
    reasons.push("identical_replay");
  }

  const keyVolume = await redisIncr(`abuse:volume:key:${keyHash}`, 60_000);
  const volumeLimit = Number(process.env.EMAIL_ABUSE_VOLUME_LIMIT || 5000);
  if (keyVolume.count > volumeLimit) {
    score += 25;
    reasons.push("sustained_burst");
  }

  const invalidAuth = await redisGet(`abuse:authfail:${ip}`);
  if (Number(invalidAuth || 0) > 20) {
    score += 40;
    reasons.push("auth_abuse");
  }

  const decision =
    score >= 80 ? "block" : score >= 40 ? "delay" : "allow";

  if (decision !== "allow") {
    writeSystemLog({
      level: decision === "block" ? "warn" : "info",
      category: "security",
      message: `Email abuse engine ${decision}`,
      ip,
      userAgent: req.headers["user-agent"] || "",
      path: req.originalUrl,
      method: req.method,
      requestId: req.requestId,
      meta: { score, reasons, decision, keyHash },
    }).catch(() => {});
  }

  return {
    decision,
    score,
    reasons,
    delayMs: decision === "delay" ? Math.min(2500, 400 + score * 20) : 0,
  };
}

export async function recordAuthFailure(req) {
  const ip = clientIp(req);
  const { count } = await redisIncr(`abuse:authfail:${ip}`, 15 * 60 * 1000);
  if (count >= 30) {
    await redisSet(`ban:ip:${ip}`, "auth-abuse", 30 * 60 * 1000);
  }
}

export function abuseGuard(req, res, next) {
  evaluateEmailAbuse(req)
    .then(async (result) => {
      req.abuseResult = result;
      if (result.decision === "block") {
        return res.status(400).json({
          error: "Request rejected by email security engine",
          reasons: result.reasons,
        });
      }
      if (result.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, result.delayMs));
      }
      return next();
    })
    .catch(() => next());
}
