export const queryKeys = {
  auth: {
    all: ["auth"],
    me: () => [...queryKeys.auth.all, "me"],
  },
  credentials: {
    all: ["credentials"],
    list: () => [...queryKeys.credentials.all, "list"],
    decrypted: (id) => [...queryKeys.credentials.all, "decrypted", id],
  },
  apiKeys: {
    all: ["apiKeys"],
    list: () => [...queryKeys.apiKeys.all, "list"],
  },
  templates: {
    all: ["templates"],
    public: (params = {}) => [...queryKeys.templates.all, "public", params],
    my: (params = {}) => [...queryKeys.templates.all, "my", params],
    variables: (templateId) => [...queryKeys.templates.all, "variables", templateId],
  },
  dashboard: {
    all: ["dashboard"],
    stats: (params = {}) => [...queryKeys.dashboard.all, "stats", params],
    preferences: () => [...queryKeys.dashboard.all, "preferences"],
  },
  support: {
    all: ["support"],
    myTickets: (params) =>
      params === undefined
        ? [...queryKeys.support.all, "my-tickets"]
        : [...queryKeys.support.all, "my-tickets", params],
    myTicket: (id) => [...queryKeys.support.all, "my-ticket", id],
    issues: () => [...queryKeys.support.all, "issues"],
    incidents: () => [...queryKeys.support.all, "incidents"],
  },
  console: {
    all: ["console"],
    session: () => [...queryKeys.console.all, "session"],
    authenticator: () => [...queryKeys.console.all, "authenticator"],
    emailDelivery: () => [...queryKeys.console.all, "email-delivery"],
    dataArchive: () => [...queryKeys.console.all, "data-archive"],
    dataArchiveConnections: () => [...queryKeys.console.all, "data-archive", "connections"],
    dataArchiveJobs: () => [...queryKeys.console.all, "data-archive", "jobs"],
    dataArchiveRecords: (params = {}) =>
      [...queryKeys.console.all, "data-archive", "records", params],
    overview: () => [...queryKeys.console.all, "overview"],
    health: () => [...queryKeys.console.all, "health"],
    logs: (params = {}) => [...queryKeys.console.all, "logs", params],
    users: (params = {}) => [...queryKeys.console.all, "users", params],
    user: (id) => [...queryKeys.console.all, "user", id],
    emails: (params = {}) => [...queryKeys.console.all, "emails", params],
    email: (id) => [...queryKeys.console.all, "email", id],
    tickets: (params = {}) => [...queryKeys.console.all, "tickets", params],
    ticket: (id) => [...queryKeys.console.all, "ticket", id],
    incidents: (params = {}) => [...queryKeys.console.all, "incidents", params],
    redis: () => [...queryKeys.console.all, "redis"],
  },
};
