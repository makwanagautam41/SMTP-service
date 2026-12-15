import axios from "axios";

export const USER_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
if (!USER_API_BASE_URL) {
  throw new Error("VITE_API_BASE_URL must be set in the client .env");
}

export const USER_API_BACKUP_BASE_URL =
  import.meta.env.VITE_API_BASE_URL_BACKUP || "";

export const SMTP_API_BASE_URL = import.meta.env.VITE_SMTP_SERVER_API_BASE_URL;
if (!SMTP_API_BASE_URL) {
  throw new Error(
    "VITE_SMTP_SERVER_API_BASE_URL must be set in the client .env",
  );
}

const AUTH_TOKEN_KEY = "smtplite.auth.token";
const CONSOLE_TOKEN_KEY = "smtplite.console.token";

export function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Storage can be unavailable in private modes; cookie auth still works.
  }
}

export function clearAuthToken() {
  setAuthToken("");
}

export function getConsoleToken() {
  try {
    return sessionStorage.getItem(CONSOLE_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setConsoleToken(token) {
  try {
    if (token) sessionStorage.setItem(CONSOLE_TOKEN_KEY, token);
    else sessionStorage.removeItem(CONSOLE_TOKEN_KEY);
  } catch {
    // Console state also lives in memory while the tab is open.
  }
}

export function clearConsoleToken() {
  setConsoleToken("");
}

export class ApiError extends Error {
  constructor(message, status = 500, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

let onUnauthorizedCallback = null;
let onConsoleUnauthorizedCallback = null;
let activeRequestCount = 0;
const requestProgressListeners = new Set();

function notifyRequestProgress() {
  requestProgressListeners.forEach((listener) => listener(activeRequestCount));
}

export function subscribeToRequestProgress(listener) {
  requestProgressListeners.add(listener);
  listener(activeRequestCount);
  return () => requestProgressListeners.delete(listener);
}

export function beginTrackedRequest() {
  activeRequestCount += 1;
  notifyRequestProgress();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeRequestCount = Math.max(activeRequestCount - 1, 0);
    notifyRequestProgress();
  };
}

function beginAxiosRequest(config) {
  if (config.__skipProgress) return config;
  config.__releaseRequestProgress = beginTrackedRequest();
  return config;
}

function endAxiosRequest(config) {
  config?.__releaseRequestProgress?.();
}

export function registerUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

export function registerConsoleUnauthorizedHandler(handler) {
  onConsoleUnauthorizedCallback = handler;
}

export const apiClient = axios.create({
  baseURL: USER_API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
});

apiClient.interceptors.request.use((config) => {
  const token = getAuthToken();
  const consoleToken = getConsoleToken();
  config.headers = config.headers || {};
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (consoleToken && !config.headers["x-console-token"]) {
    config.headers["x-console-token"] = consoleToken;
  }
  return beginAxiosRequest(config);
});

apiClient.interceptors.response.use(
  (response) => {
    endAxiosRequest(response.config);
    return response.data;
  },
  (error) => {
    endAxiosRequest(error.config);
    const requestUrl = error.config?.url || "";
    const isNetworkFailure = !error.response && error.code !== "ERR_CANCELED";
    const method = String(error.config?.method || "get").toLowerCase();
    const safeToReplay = ["get", "head", "options"].includes(method);

    // Keep the Vercel deployment as a warm fallback for reads. A timed-out
    // write may already have committed, and the backup may use another database.
    if (
      isNetworkFailure &&
      safeToReplay &&
      USER_API_BACKUP_BASE_URL &&
      !error.config?.__backupRetry &&
      error.config?.baseURL !== USER_API_BACKUP_BASE_URL
    ) {
      return apiClient({
        ...error.config,
        baseURL: USER_API_BACKUP_BASE_URL,
        __backupRetry: true,
      });
    }

    const status =
      error.response?.status || (error.code === "ERR_CANCELED" ? 0 : 500);
    const data = error.response?.data || null;
    const message =
      data?.message ||
      data?.error ||
      (error.code === "ERR_CANCELED" ? "Request cancelled" : error.message) ||
      "Something went wrong";

    if (status === 401) {
      if (requestUrl.includes("/console/") && !requestUrl.includes("/console/auth/")) {
        clearConsoleToken();
        onConsoleUnauthorizedCallback?.();
      } else if (!requestUrl.includes("/console/")) {
        clearAuthToken();
        // Avoid redirect loop when checking current session on /users/me or logging in
        if (
          (!requestUrl.includes("/users/me") ||
            error.config?.headers?.["X-Require-Auth"]) &&
          onUnauthorizedCallback
        ) {
          onUnauthorizedCallback(requestUrl);
        }
      }
    }

    return Promise.reject(new ApiError(message, status, data));
  },
);

export const smtpApiClient = axios.create({
  baseURL: SMTP_API_BASE_URL,
  timeout: 30000,
});

smtpApiClient.interceptors.request.use(beginAxiosRequest);

smtpApiClient.interceptors.response.use(
  (response) => {
    endAxiosRequest(response.config);
    return response.data;
  },
  (error) => {
    endAxiosRequest(error.config);
    const status = error.response?.status || 500;
    const data = error.response?.data || null;
    const message =
      data?.error || data?.message || error.message || "Request failed";
    return Promise.reject(new ApiError(message, status, data));
  },
);
