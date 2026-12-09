import axios from "axios";

export const USER_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api";

export const SMTP_API_BASE_URL =
  import.meta.env.VITE_SMTP_SERVER_API_BASE_URL || "http://localhost:5000";

export class ApiError extends Error {
  constructor(message, status = 500, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

let onUnauthorizedCallback = null;

export function registerUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

export const apiClient = axios.create({
  baseURL: USER_API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status || (error.code === "ERR_CANCELED" ? 0 : 500);
    const data = error.response?.data || null;
    const message =
      data?.message ||
      data?.error ||
      (error.code === "ERR_CANCELED" ? "Request cancelled" : error.message) ||
      "Something went wrong";

    if (status === 401 && onUnauthorizedCallback) {
      const requestUrl = error.config?.url || "";
      // Avoid redirect loop when checking current session on /users/me or logging in
      if (!requestUrl.includes("/users/me") || error.config?.headers?.["X-Require-Auth"]) {
        onUnauthorizedCallback(requestUrl);
      }
    }

    return Promise.reject(new ApiError(message, status, data));
  }
);

export const smtpApiClient = axios.create({
  baseURL: SMTP_API_BASE_URL,
  timeout: 30000,
});

smtpApiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status || 500;
    const data = error.response?.data || null;
    const message = data?.error || data?.message || error.message || "Request failed";
    return Promise.reject(new ApiError(message, status, data));
  }
);
