export const DASHBOARD_WIDGET_REGISTRY = [
  { id: "kpis", defaultEnabled: true, defaultOrder: 0 },
  { id: "volumeChart", defaultEnabled: true, defaultOrder: 1 },
  { id: "statusBreakdown", defaultEnabled: true, defaultOrder: 2 },
  { id: "apiKeyBreakdown", defaultEnabled: true, defaultOrder: 3 },
  { id: "credentialBreakdown", defaultEnabled: true, defaultOrder: 4 },
  { id: "templateBreakdown", defaultEnabled: true, defaultOrder: 5 },
  { id: "recentActivity", defaultEnabled: true, defaultOrder: 6 },
  { id: "deliveryLogs", defaultEnabled: true, defaultOrder: 7 },
];

const VALID_IDS = new Set(DASHBOARD_WIDGET_REGISTRY.map((w) => w.id));

/**
 * Merges saved user widget preferences against the current canonical registry.
 * Newly introduced widgets automatically appear with their defaults without
 * requiring any database migration for existing users.
 */
export function mergeDashboardPreferences(saved) {
  const layout = saved?.layout === "compact" ? "compact" : "grid";
  const savedList = Array.isArray(saved?.widgets) ? saved.widgets : [];
  const savedMap = new Map(
    savedList
      .filter((item) => item && VALID_IDS.has(item.id))
      .map((item) => [item.id, item])
  );

  const merged = DASHBOARD_WIDGET_REGISTRY.map((def) => {
    const existing = savedMap.get(def.id);
    return {
      id: def.id,
      enabled:
        existing && typeof existing.enabled === "boolean"
          ? existing.enabled
          : def.defaultEnabled,
      order:
        existing && typeof existing.order === "number"
          ? existing.order
          : DASHBOARD_WIDGET_REGISTRY.length + def.defaultOrder,
    };
  });

  merged.sort((a, b) => a.order - b.order);

  return {
    layout,
    widgets: merged.map((w, index) => ({
      id: w.id,
      enabled: w.enabled,
      order: index,
    })),
  };
}

export function sanitizeDashboardPreferencesInput(body = {}) {
  const layout = body.layout === "compact" ? "compact" : "grid";
  const incomingWidgets = Array.isArray(body.widgets) ? body.widgets : [];

  const sanitized = [];
  const seen = new Set();

  for (const item of incomingWidgets) {
    if (!item || !VALID_IDS.has(item.id) || seen.has(item.id)) continue;
    seen.add(item.id);
    sanitized.push({
      id: item.id,
      enabled: Boolean(item.enabled),
      order: typeof item.order === "number" ? item.order : sanitized.length,
    });
  }

  return mergeDashboardPreferences({ layout, widgets: sanitized });
}
