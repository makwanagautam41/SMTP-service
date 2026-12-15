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

export const supportEndpoints = {
  contact: (payload) => apiClient.post("/support/contact", payload),
  myTickets: ({ page = 1, limit = 50, status = "all" } = {}) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (status && status !== "all") params.set("status", String(status));
    return apiClient.get(`/support/my-tickets?${params.toString()}`);
  },
  myTicket: (id) => apiClient.get(`/support/my-tickets/${id}`),
  reply: (id, body, clientRequestId) =>
    apiClient.post(`/support/my-tickets/${id}/reply`, { body, clientRequestId }),
  myIssues: () => apiClient.get("/support/my-issues"),
  publicIncidents: () => apiClient.get("/support/incidents"),
};

export const consoleEndpoints = {
  requestOtp: (payload) => apiClient.post("/console/auth/request-otp", payload),
  verifyOtp: (payload) => apiClient.post("/console/auth/verify-otp", payload),
  session: () => apiClient.get("/console/session"),
  heartbeat: () =>
    apiClient.post("/console/session/heartbeat", {}, { __skipProgress: true }),
  logout: () => apiClient.post("/console/session/logout"),
  authenticator: () => apiClient.get("/console/authenticator"),
  beginAuthenticatorSetup: (password) =>
    apiClient.post("/console/authenticator/setup", { password }),
  enableAuthenticator: (code) =>
    apiClient.post("/console/authenticator/enable", { code }),
  disableAuthenticator: (code) =>
    apiClient.post("/console/authenticator/disable", { code }),
  revokeTrustedDevices: () => apiClient.delete("/console/authenticator/devices"),
  emailDeliverySettings: () => apiClient.get("/console/email-delivery"),
  updateEmailDeliverySetting: (type, enabled) =>
    apiClient.patch("/console/email-delivery", { type, enabled }),
  dataArchiveStatus: () => apiClient.get("/console/data-archive/status"),
  dataArchiveConnections: () => apiClient.get("/console/data-archive/connections"),
  createDataArchiveConnection: (payload) =>
    apiClient.post("/console/data-archive/connections", payload),
  updateDataArchiveConnection: (id, payload) =>
    apiClient.patch(`/console/data-archive/connections/${id}`, payload),
  deleteDataArchiveConnection: (id) =>
    apiClient.delete(`/console/data-archive/connections/${id}`),
  testDataArchiveConnection: (id) =>
    apiClient.post(`/console/data-archive/connections/${id}/test`),
  estimateDataArchive: (payload) =>
    apiClient.post("/console/data-archive/estimate", payload),
  dataArchiveJobs: (params = {}) =>
    apiClient.get(`/console/data-archive/jobs?${new URLSearchParams(params).toString()}`),
  startDataArchiveJob: (payload) =>
    apiClient.post("/console/data-archive/jobs", payload),
  resumeDataArchiveJob: (id) =>
    apiClient.post(`/console/data-archive/jobs/${id}/resume`),
  dataArchiveRecords: (params = {}) =>
    apiClient.get(`/console/data-archive/records?${new URLSearchParams(params).toString()}`),
  overview: () => apiClient.get("/console/overview"),
  health: () => apiClient.get("/console/health"),
  logs: (params = {}) => apiClient.get(`/console/logs?${new URLSearchParams(params).toString()}`),
  resolveLog: (id, resolutionNote) =>
    apiClient.post(`/console/logs/${id}/resolve`, { resolutionNote }),
  users: (params = {}) => apiClient.get(`/console/users?${new URLSearchParams(params).toString()}`),
  user: (id) => apiClient.get(`/console/users/${id}`),
  updateUserAccess: (id, payload) => apiClient.patch(`/console/users/${id}/access`, payload),
  emails: (params = {}) => apiClient.get(`/console/emails?${new URLSearchParams(params).toString()}`),
  email: (id, includeArchive = false) =>
    apiClient.get(`/console/emails/${id}?includeArchive=${includeArchive}`),
  retryEmail: (id) => apiClient.post(`/console/emails/${id}/retry`),
  deleteEmail: (id) => apiClient.delete(`/console/emails/${id}`),
  tickets: (params = {}) => apiClient.get(`/console/tickets?${new URLSearchParams(params).toString()}`),
  ticket: (id) => apiClient.get(`/console/tickets/${id}`),
  updateTicket: (id, payload) => apiClient.patch(`/console/tickets/${id}`, payload),
  addTicketNote: (id, payload) => apiClient.post(`/console/tickets/${id}/notes`, payload),
  resolveTicket: (id, resolution) =>
    apiClient.post(`/console/tickets/${id}/resolve`, { resolution }),
  incidents: (params = {}) => apiClient.get(`/console/incidents?${new URLSearchParams(params).toString()}`),
  createIncident: (payload) => apiClient.post("/console/incidents", payload),
  updateIncident: (id, payload) => apiClient.patch(`/console/incidents/${id}`, payload),
  addIncidentNote: (id, payload) => apiClient.post(`/console/incidents/${id}/notes`, payload),
  redisConfigs: () => apiClient.get("/console/redis"),
  createRedisConfig: (payload) => apiClient.post("/console/redis", payload),
  updateRedisConfig: (id, payload) => apiClient.patch(`/console/redis/${id}`, payload),
  deleteRedisConfig: (id) => apiClient.delete(`/console/redis/${id}`),
  testRedisConfig: (id) => apiClient.post(`/console/redis/${id}/test`),
};
