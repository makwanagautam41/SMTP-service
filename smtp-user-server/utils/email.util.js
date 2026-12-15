import axios from "axios";

function getApiBase() {
  const apiBase = process.env.SMTPLITE_API_URL?.trim().replace(/\/+$/, "");
  if (!apiBase) {
    throw new Error("SMTPLITE_API_URL must be set in the user-server .env");
  }
  return apiBase;
}

export async function sendEmail(
  {
    to,
    subject,
    html,
    text = "",
    from,
    type,
    meta,
    templateId,
    variables,
  },
  { waitForStatus = false, timeoutMs } = {},
) {
  if (!to) throw new Error("Recipient 'to' is required");

  const apiBase = getApiBase();
  const sendUrl = /\/api\/email\/send$/.test(apiBase)
    ? apiBase
    : `${apiBase}/api/email/send`;
  const eventsUrlBase = `${apiBase}/api/email/events`.replace(/\/+$/, "");
  const statusTimeoutMs = Number(process.env.SMTPLITE_TIMEOUT_MS || 180000);
  const requestTimeoutMs = Number(
    timeoutMs ?? process.env.SMTPLITE_SEND_TIMEOUT_MS ?? 10000,
  );
  const internalSecret = process.env.INTERNAL_SERVER_SECRET || "";

  const payload = {
    to,
    subject,
    html,
    text,
    from: from ?? process.env.SMTPLITE_RELAY_USER ?? "no-reply@localhost",
    type,
    meta,
    templateId,
    variables,
  };

  const resp = await axios.post(sendUrl, payload, {
    headers: {
      "Content-Type": "application/json",
      ...(internalSecret && { "x-api-key": internalSecret }),
      ...(internalSecret && {
        "x-internal-secret": internalSecret,
      }),
    },
    timeout: requestTimeoutMs,
  });

  const emailId = resp?.data?.id || null;

  if (!emailId) return { emailId: null, status: "queued" };
  if (!waitForStatus) return { emailId, status: "queued" };

  const status = await waitEmailStatus(
    emailId,
    statusTimeoutMs,
    eventsUrlBase,
    internalSecret,
  );
  return { emailId, status };
}

async function waitEmailStatus(
  emailId,
  timeoutMs,
  eventsUrlBase,
  internalSecret,
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${eventsUrlBase}/${emailId}`, {
      headers: internalSecret ? { "x-internal-secret": internalSecret } : {},
      signal: controller.signal,
    });

    if (!res.ok || !res.body) {
      clearTimeout(timer);
      return "queued";
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\n\n/);
      buffer = parts.pop();

      for (const part of parts) {
        const line = part.split("\n").find((l) => l.startsWith("data:"));
        if (!line) continue;

        try {
          const evt = JSON.parse(line.slice(5).trim());
          if (
            evt?.status === "sent" ||
            evt?.status === "failed" ||
            evt?.status === "suppressed"
          ) {
            try {
              await reader.cancel();
            } catch {}
            clearTimeout(timer);
            return evt.status;
          }
        } catch {}
      }
    }

    clearTimeout(timer);
    return "queued";
  } catch {
    clearTimeout(timer);
    return "queued";
  }
}
