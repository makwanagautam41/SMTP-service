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
};
