import { create } from "zustand";

export const useAuthStore = create((set) => ({
  user: null,
  initialized: false,
  setUser: (user) => set({ user: user || null, initialized: true }),
  clearUser: () => set({ user: null, initialized: true }),
  setInitialized: (initialized) => set({ initialized }),
}));

export const selectUser = (state) => state.user;
export const selectAuthInitialized = (state) => state.initialized;
