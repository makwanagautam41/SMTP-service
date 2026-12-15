import React, { useEffect } from "react";
import { Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import VerifyAccount from "./pages/VerifyAccount";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";
import ProtectedRoute from "./pages/ProtectedRoute";
import ApiKeys from "./pages/ApiKeys";
import AppCredentials from "./pages/AppCredentials";
import EmailTemplateBuilder from "./pages/EmailTemplateBuilder";
import EmailTemplate from "./pages/EmailTemplate";
import Documentations from "./pages/Documentations";
import Smtplite from "./pages/Smtplite";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Contact from "./pages/Contact";
import Support from "./pages/Support";
import ConsoleLogin from "./pages/console/ConsoleLogin";
import ConsoleLayout from "./pages/console/ConsoleLayout";
import ConsoleOverview from "./pages/console/ConsoleOverview";
import ConsoleUsers from "./pages/console/ConsoleUsers";
import ConsoleUserDetail from "./pages/console/ConsoleUserDetail";
import ConsoleLogs from "./pages/console/ConsoleLogs";
import ConsoleEmails from "./pages/console/ConsoleEmails";
import ConsoleSupport from "./pages/console/ConsoleSupport";
import ConsoleSupportDetail from "./pages/console/ConsoleSupportDetail";
import ConsoleIncidents from "./pages/console/ConsoleIncidents";
import ConsoleHealth from "./pages/console/ConsoleHealth";
import { Toaster } from "@/components/ui/sonner";
import SiteHeader from "@/components/site/header";
import SiteFooter from "@/components/site/footer";
import {
  registerConsoleUnauthorizedHandler,
  registerUnauthorizedHandler,
} from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { useSessionQuery } from "@/hooks/useAuthQueries";
import { useAuthStore } from "@/stores/useAuthStore";
import { useUIStore, applyThemeToDom } from "@/stores/useUIStore";

const App = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const clearUser = useAuthStore((s) => s.clearUser);
  const themeMode = useUIStore((s) => s.themeMode);
  const syncSystemTheme = useUIStore((s) => s.syncSystemTheme);

  // Hydrate auth session once globally via TanStack Query
  useSessionQuery();

  // Apply and listen for system theme changes
  useEffect(() => {
    applyThemeToDom(themeMode);
    if (themeMode !== "system") return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => syncSystemTheme();
    mediaQuery.addEventListener("change", onChange);
    return () => mediaQuery.removeEventListener("change", onChange);
  }, [themeMode, syncSystemTheme]);

  // Central 401 session-expiry handler
  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearUser();
      qc.setQueryData(queryKeys.auth.me(), null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
      const isAuthRoute =
        location.pathname.startsWith("/login") ||
        location.pathname.startsWith("/register");
      if (!isAuthRoute) {
        toast.error("Your session expired. Please sign in again.");
        const target = `${location.pathname}${location.search}`;
        navigate(`/login?redirect=${encodeURIComponent(target)}`, {
          replace: true,
        });
      }
    });

    registerConsoleUnauthorizedHandler(() => {
      if (
        location.pathname.startsWith("/console") &&
        !location.pathname.startsWith("/console/login")
      ) {
        toast.error("Console session expired. Sign in again.");
        navigate("/console/login", { replace: true });
      }
    });
  }, [clearUser, qc, navigate, location.pathname, location.search]);

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <SiteHeader />
      <Toaster position="top-right" />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify/:token" element={<VerifyAccount />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/email-template" element={<EmailTemplate />} />
          <Route path="/docs" element={<Documentations />} />
          <Route path="/smtplite" element={<Smtplite />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/console/login" element={<ConsoleLogin />} />

          <Route path="/console" element={<ConsoleLayout />}>
            <Route index element={<ConsoleOverview />} />
            <Route path="users" element={<ConsoleUsers />} />
            <Route path="users/:id" element={<ConsoleUserDetail />} />
            <Route path="logs" element={<ConsoleLogs />} />
            <Route path="emails" element={<ConsoleEmails />} />
            <Route path="support" element={<ConsoleSupport />} />
            <Route path="support/:id" element={<ConsoleSupportDetail />} />
            <Route path="incidents" element={<ConsoleIncidents />} />
            <Route path="health" element={<ConsoleHealth />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/apikeys" element={<ApiKeys />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/app-credentials" element={<AppCredentials />} />
            <Route path="/create-template" element={<EmailTemplateBuilder />} />
            <Route path="/support" element={<Support />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <SiteFooter />
    </div>
  );
};

export default App;
