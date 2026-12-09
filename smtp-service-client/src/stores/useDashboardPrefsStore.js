import { create } from "zustand";

export const DEFAULT_DASHBOARD_WIDGETS = [
  { id: "kpis", label: "Key Metrics", description: "Total volume, delivery rate, failures, and queue health", enabled: true, order: 0 },
  { id: "volumeChart", label: "Delivery Volume Over Time", description: "Daily sent, failed, and pending trend chart", enabled: true, order: 1 },
  { id: "statusBreakdown", label: "Status Distribution", description: "Proportion of delivered vs queued vs failed messages", enabled: true, order: 2 },
  { id: "apiKeyBreakdown", label: "API Key Usage", description: "Dispatch count and status split per API key", enabled: true, order: 3 },
  { id: "credentialBreakdown", label: "App Credential Usage", description: "Sending breakdown across configured SMTP identities", enabled: true, order: 4 },
  { id: "templateBreakdown", label: "Template Performance", description: "Top templates used across email traffic", enabled: true, order: 5 },
  { id: "recentActivity", label: "Recent Activity", description: "Latest delivery transitions and failure events", enabled: true, order: 6 },
  { id: "deliveryLogs", label: "Message Logs", description: "Searchable and filterable transactional log table", enabled: true, order: 7 },
];

export function mergeWidgetsWithDefaults(savedWidgets = []) {
  const savedMap = new Map(
    (Array.isArray(savedWidgets) ? savedWidgets : []).map((w) => [w.id, w])
  );

  const merged = DEFAULT_DASHBOARD_WIDGETS.map((def, idx) => {
    const saved = savedMap.get(def.id);
    return {
      ...def,
      enabled: saved && typeof saved.enabled === "boolean" ? saved.enabled : def.enabled,
      order: saved && typeof saved.order === "number" ? saved.order : DEFAULT_DASHBOARD_WIDGETS.length + idx,
    };
  });

  // Preserve original default index if saved order was missing
  return merged
    .sort((a, b) => a.order - b.order)
    .map((item, index) => ({ ...item, order: index }));
}

export const useDashboardPrefsStore = create((set) => ({
  layout: "grid",
  widgets: DEFAULT_DASHBOARD_WIDGETS,
  range: "30d",

  setRange: (range) => set({ range }),

  syncPreferences: (prefs) => {
    if (!prefs) return;
    set({
      layout: prefs.layout === "compact" ? "compact" : "grid",
      widgets: mergeWidgetsWithDefaults(prefs.widgets),
    });
  },

  setPreferences: ({ layout, widgets }) =>
    set((state) => ({
      layout: layout ?? state.layout,
      widgets: widgets ?? state.widgets,
    })),
}));
