function getArchiveApiBase() {
  const configured = String(process.env.SMTPLITE_API_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const secret = String(process.env.INTERNAL_SERVER_SECRET || "");
  if (!configured) throw new Error("SMTPLITE_API_URL is not configured");
  if (!secret) throw new Error("INTERNAL_SERVER_SECRET is not configured");

  const base = configured.replace(/\/api(?:\/email\/send)?$/, "");
  return { url: `${base}/api/internal/archive`, secret };
}

export async function requestSmtpArchive({
  method = "GET",
  path,
  body,
  timeoutMs = 8000,
} = {}) {
  const { url, secret } = getArchiveApiBase();
  const response = await fetch(`${url}${path}`, {
    method,
    headers: {
      "x-internal-secret": secret,
      ...(body && { "Content-Type": "application/json" }),
    },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success === false) {
    const error = new Error(
      payload?.message || `SMTP VPS archive API returned ${response.status}`,
    );
    error.status = response.status;
    throw error;
  }
  return payload;
}
