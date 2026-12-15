import crypto from "crypto";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SHORTENER_PATTERN = /(bit\.ly|tinyurl\.com|goo\.gl|t\.co|is\.gd|buff\.ly|cutt\.ly)\//i;
const SPAMMY_SUBJECT_PATTERN =
  /(100% free|act now|buy now|claim your|limited time|make money|no credit card|risk[- ]free|urgent action|winner|congratulations you|viagra|casino|crypto giveaway)/i;

function stripTags(html = "") {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeDisplayName(name = "") {
  return String(name)
    .replace(/[\r\n<>"]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 78);
}

function extractAddress(value = "") {
  const raw = String(value || "").trim();
  const angled = raw.match(/<([^>]+)>/);
  const candidate = (angled ? angled[1] : raw).trim().toLowerCase();
  return EMAIL_PATTERN.test(candidate) ? candidate : "";
}

function extractDisplayName(value = "") {
  const raw = String(value || "").trim();
  const angled = raw.match(/^(.*)<[^>]+>$/);
  if (!angled) return "";
  return sanitizeDisplayName(angled[1].replace(/^["']|["']$/g, ""));
}

/**
 * Remove constructs that inbox providers and spam engines treat as hostile.
 * This is intentionally conservative: it never rewrites copy, only strips
 * active content that email clients block anyway.
 */
export function sanitizeOutboundHtml(html = "") {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>/gi, "")
    .replace(/<form[\s\S]*?<\/form>/gi, "")
    .replace(/<meta[^>]+http-equiv=["']?refresh[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"')
    .replace(/(href|src)\s*=\s*javascript:[^\s>]+/gi, '$1="#"')
    .replace(/\u0000/g, "");
}

function wrapHtmlDocument(html, subject) {
  const body = sanitizeOutboundHtml(html).trim();
  if (!body) {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${escapeHtml(subject || "Message")}</title></head><body></body></html>`;
  }
  if (/<html[\s>]/i.test(body)) {
    if (!/<meta[^>]+charset=/i.test(body)) {
      return body.replace(/<head([^>]*)>/i, `<head$1><meta charset="UTF-8">`);
    }
    return body;
  }
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <title>${escapeHtml(subject || "Message")}</title>
</head>
<body style="margin:0;padding:0;background:#ffffff;color:#111111;font-family:Arial,Helvetica,sans-serif;">
  ${body}
</body>
</html>`;
}

function normalizeRecipients(to) {
  return String(to || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}

/**
 * Score a message for common spam heuristics. This is diagnostic only:
 * legitimate senders are never blocked by the score.
 */
export function analyzeDeliverability({ to, subject, html, text }) {
  const warnings = [];
  let score = 0;

  const subjectText = String(subject || "").trim();
  const htmlText = String(html || "");
  const plain = String(text || "").trim() || stripTags(htmlText);
  const links = htmlText.match(/https?:\/\/[^\s"'<>]+/gi) || [];
  const rawLinks = plain.match(/https?:\/\/[^\s"'<>]+/gi) || [];

  if (!subjectText) {
    score += 25;
    warnings.push("missing_subject");
  } else if (subjectText.length > 120) {
    score += 8;
    warnings.push("long_subject");
  }
  if (subjectText && subjectText === subjectText.toUpperCase() && /[A-Z]{6,}/.test(subjectText)) {
    score += 12;
    warnings.push("shouting_subject");
  }
  if (SPAMMY_SUBJECT_PATTERN.test(subjectText)) {
    score += 15;
    warnings.push("spammy_subject_phrase");
  }
  if (!plain) {
    score += 20;
    warnings.push("missing_text_alternative");
  }
  if (htmlText && plain && htmlText.length > 0) {
    const textRatio = plain.length / Math.max(htmlText.length, 1);
    if (textRatio < 0.02) {
      score += 10;
      warnings.push("image_or_markup_heavy");
    }
  }
  if (links.length > 30) {
    score += 12;
    warnings.push("excessive_links");
  }
  if (links.some((url) => SHORTENER_PATTERN.test(url))) {
    score += 10;
    warnings.push("shortened_links");
  }
  if (links.length >= 3) {
    const urlMatches = (htmlText.match(/https?:\/\/[^\s"'<>]+/gi) || []).length;
    const anchorMatches = (htmlText.match(/<a\s/gi) || []).length;
    if (anchorMatches === 0 && urlMatches > 0 && rawLinks.length === 0) {
      score += 8;
      warnings.push("link_text_mismatch");
    }
  }
  if (/(.)\1{500,}/.test(htmlText) || /(.)\1{500,}/.test(plain)) {
    score += 15;
    warnings.push("repetitive_body");
  }
  if (/<script[\s>]/i.test(htmlText) || /javascript:/i.test(htmlText)) {
    score += 20;
    warnings.push("active_content_removed");
  }

  return {
    score,
    level: score >= 50 ? "high" : score >= 25 ? "medium" : "low",
    warnings,
  };
}

/**
 * Build a mailbox-aligned, multipart message that inbox providers can authenticate.
 * The envelope and From address always match the authenticated SMTP account, so the
 * relay signs a message with a From domain it is actually authorized to send for.
 */
export function buildDeliverableMessage({
  authenticatedEmail,
  displayName,
  requestedFrom,
  to,
  subject,
  html,
  text,
  replyTo,
  unsubscribeMailto,
  bulk = false,
  transactional = false,
  contentLanguage = "en",
}) {
  const mailbox = String(authenticatedEmail || "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(mailbox)) {
    throw new Error("Authenticated sender mailbox is invalid");
  }

  const requestedName =
    sanitizeDisplayName(displayName) ||
    extractDisplayName(requestedFrom) ||
    mailbox.split("@")[0];

  const domain = mailbox.split("@")[1];
  const sanitizedHtml = sanitizeOutboundHtml(html);
  const plain =
    String(text || "").trim() ||
    stripTags(sanitizedHtml) ||
    String(subject || "Message");
  const htmlBody = wrapHtmlDocument(
    sanitizedHtml || `<p>${escapeHtml(plain)}</p>`,
    subject
  );
  const safeSubject =
    String(subject || "")
      .replace(/[\r\n]+/g, " ")
      .trim()
      .slice(0, 200) || "(no subject)";

  const safeReplyTo =
    extractAddress(replyTo) || extractAddress(requestedFrom) || mailbox;

  const headers = {
    "Content-Language": String(contentLanguage || "en").slice(0, 12),
    "X-Mailer": "SMTPLite/1.0",
  };

  if (transactional) {
    headers["Auto-Submitted"] = "auto-generated";
    headers["X-Auto-Response-Suppress"] = "All";
  }

  if (bulk && unsubscribeMailto) {
    headers["List-Unsubscribe"] = `<mailto:${unsubscribeMailto}?subject=unsubscribe>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  return {
    from: `"${requestedName}" <${mailbox}>`,
    sender: mailbox,
    replyTo: safeReplyTo,
    to: normalizeRecipients(to),
    subject: safeSubject,
    text: plain,
    html: htmlBody,
    date: new Date(),
    messageId: `<${crypto.randomUUID()}@${domain}>`,
    encoding: "utf-8",
    headers,
    envelope: {
      from: mailbox,
      to: normalizeRecipients(to),
    },
    priority: "normal",
  };
}

export function htmlToText(html) {
  return stripTags(html);
}
