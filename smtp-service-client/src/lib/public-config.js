import {
  SMTP_API_BASE_URL,
  USER_API_BASE_URL,
} from "@/lib/api-client";

function parseUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

const smtpUrl = parseUrl(SMTP_API_BASE_URL);
const userUrl = parseUrl(USER_API_BASE_URL);

export const PUBLIC_DEPLOYMENT = {
  smtpApiBaseUrl: SMTP_API_BASE_URL,
  userApiBaseUrl: USER_API_BASE_URL,
  apiHost: import.meta.env.VITE_PUBLIC_API_HOST || smtpUrl?.hostname || "localhost",
  userApiHost: userUrl?.hostname || "localhost",
  userApiPort: import.meta.env.VITE_PUBLIC_USER_API_PORT || userUrl?.port || "",
  smtpApiPort: import.meta.env.VITE_PUBLIC_SMTP_API_PORT || smtpUrl?.port || "",
  healthUrl: `${String(SMTP_API_BASE_URL || "").replace(/\/+$/, "")}/health`,
  siteUrl: import.meta.env.VITE_PUBLIC_SITE_URL || window.location.origin,
  protocol: smtpUrl?.protocol?.replace(":", "") || "http",
};
