import { create } from "zustand";
import { persist } from "zustand/middleware";

export function getSystemTheme() {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function resolveTheme(mode) {
  return mode === "system" ? getSystemTheme() : mode;
}

export function applyThemeToDom(mode) {
  if (typeof document === "undefined") return "light";
  const resolved = resolveTheme(mode);
  document.documentElement.classList.remove("light", "dark");
  document.documentElement.classList.add(resolved);
  return resolved;
}

export const useUIStore = create(
  persist(
    (set, get) => ({
      themeMode: "system",
      resolvedTheme: resolveTheme("system"),

      setThemeMode: (mode) => {
        const resolved = applyThemeToDom(mode);
        set({ themeMode: mode, resolvedTheme: resolved });
      },

      toggleTheme: () => {
        const currentResolved = get().resolvedTheme;
        const nextMode = currentResolved === "dark" ? "light" : "dark";
        const resolved = applyThemeToDom(nextMode);
        set({ themeMode: nextMode, resolvedTheme: resolved });
      },

      syncSystemTheme: () => {
        if (get().themeMode !== "system") return;
        const resolved = applyThemeToDom("system");
        set({ resolvedTheme: resolved });
      },
    }),
    {
      name: "smtplite-ui-storage",
      partialize: (state) => ({ themeMode: state.themeMode }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const resolved = applyThemeToDom(state.themeMode || "system");
          state.resolvedTheme = resolved;
        }
      },
    }
  )
);

export const selectTheme = (state) => state.resolvedTheme;
export const selectThemeMode = (state) => state.themeMode;
