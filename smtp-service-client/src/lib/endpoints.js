import { apiClient } from "./api-client";

export const authEndpoints = {
  getMe: () => apiClient.get("/users/me"),
  login: (payload) => apiClient.post("/users/login", payload),
  register: (payload) => apiClient.post("/users/register", payload),
  logout: () => apiClient.post("/users/logout"),
  verifyAccount: (token) => apiClient.post(`/users/verify/${token}`),
  forgotPassword: (email) => apiClient.post("/users/forgot-password", { email }),
  verifyResetToken: (token) => apiClient.get(`/users/verify-reset-token/${token}`),
  resetPassword: (token, password) =>
    apiClient.post(`/users/reset-password/${token}`, { password }),
  updateProfile: (payload) => apiClient.patch("/users/me", payload),
  requestEmailOtp: (newEmail) =>
    apiClient.post("/users/me/email/request-otp", { newEmail }),
  verifyEmailOtp: (otp) =>
    apiClient.post("/users/me/email/verify-otp", { otp }),
};

export const credentialEndpoints = {
  list: () => apiClient.get("/users/app/credentials"),
  create: (payload) => apiClient.post("/users/app/create-credentials", payload),
  update: (id, payload) => apiClient.patch(`/users/app/credentials/${id}`, payload),
  remove: (id) => apiClient.delete(`/users/app/${id}`),
  decrypt: (id) => apiClient.get(`/users/app/credentials/${id}/decrypted`),
};

export const apiKeyEndpoints = {
  list: () => apiClient.get("/users/api-keys"),
  create: (payload) => apiClient.post("/users/create-api-key", payload),
  update: (id, payload) => apiClient.patch(`/users/api-keys/${id}`, payload),
  toggle: (id) => apiClient.patch(`/users/${id}/toggle`),
  remove: (id) => apiClient.delete(`/users/${id}`),
};

export const templateEndpoints = {
  listPublic: ({ page = 1, limit = 9, search = "", type = "" } = {}) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (search) params.set("search", search);
    if (type) params.set("type", type);
    return apiClient.get(`/users/email-templates/public?${params.toString()}`);
  },
  listMy: ({ page = 1, limit = 9, search = "", type = "" } = {}) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (search) params.set("search", search);
    if (type) params.set("type", type);
    return apiClient.get(`/users/email-templates/my?${params.toString()}`);
  },
  create: (payload) => apiClient.post("/users/create-email-template", payload),
  update: (id, payload) => apiClient.patch(`/users/email-templates/${id}`, payload),
  remove: (id) => apiClient.delete(`/users/email-templates/${id}`),
  saveCopy: (id) => apiClient.post(`/users/email-templates/${id}/save`),
  getVariables: (templateId, signal) =>
    apiClient.post("/users/get-variables", { templateId }, { signal }),
};

export const dashboardEndpoints = {
  getStats: ({ page = 1, limit = 10, status = "all", range = "30d", search = "", apiKeyId = "all" } = {}) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      status: String(status),
      range: String(range),
    });
    if (search) params.set("search", search);
    if (apiKeyId && apiKeyId !== "all") params.set("apiKeyId", String(apiKeyId));
    return apiClient.get(`/users/dashboard?${params.toString()}`);
  },
  getPreferences: () => apiClient.get("/users/dashboard/preferences"),
  updatePreferences: (payload) => apiClient.patch("/users/dashboard/preferences", payload),
};
