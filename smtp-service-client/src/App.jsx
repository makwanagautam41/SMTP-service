import React, { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import ProtectedRoute from "./pages/ProtectedRoute";
import ConsoleLayout from "./pages/console/ConsoleLayout";
import { Toaster } from "@/components/ui/sonner";
import GlobalRequestProgress from "@/components/shared/GlobalRequestProgress";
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

const VerifyAccount = lazy(() => import("./pages/VerifyAccount"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Index = lazy(() => import("./pages/Index"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Profile = lazy(() => import("./pages/Profile"));
const ApiKeys = lazy(() => import("./pages/ApiKeys"));
const AppCredentials = lazy(() => import("./pages/AppCredentials"));
const EmailTemplateBuilder = lazy(() => import("./pages/EmailTemplateBuilder"));
const EmailTemplate = lazy(() => import("./pages/EmailTemplate"));
const Documentations = lazy(() => import("./pages/Documentations"));
const Smtplite = lazy(() => import("./pages/Smtplite"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Contact = lazy(() => import("./pages/Contact"));
const Support = lazy(() => import("./pages/Support"));
const ConsoleLogin = lazy(() => import("./pages/console/ConsoleLogin"));
const ConsoleOverview = lazy(() => import("./pages/console/ConsoleOverview"));
const ConsoleUsers = lazy(() => import("./pages/console/ConsoleUsers"));
const ConsoleUserDetail = lazy(() => import("./pages/console/ConsoleUserDetail"));
const ConsoleLogs = lazy(() => import("./pages/console/ConsoleLogs"));
const ConsoleEmails = lazy(() => import("./pages/console/ConsoleEmails"));
const ConsoleSupport = lazy(() => import("./pages/console/ConsoleSupport"));
const ConsoleSupportDetail = lazy(() => import("./pages/console/ConsoleSupportDetail"));
const ConsoleIncidents = lazy(() => import("./pages/console/ConsoleIncidents"));
const ConsoleHealth = lazy(() => import("./pages/console/ConsoleHealth"));
const ConsoleRedis = lazy(() => import("./pages/console/ConsoleRedis"));
const ConsoleSecurity = lazy(() => import("./pages/console/ConsoleSecurity"));
const ConsoleEmailSettings = lazy(() => import("./pages/console/ConsoleEmailSettings"));
const ConsoleDataArchive = lazy(() => import("./pages/console/ConsoleDataArchive"));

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
      <GlobalRequestProgress />
      <Toaster position="top-right" />

      <main className="flex-1">
        <Suspense
          fallback={
            <div
              className="mx-auto w-full max-w-7xl space-y-4 px-4 py-10 sm:px-6 lg:px-8"
              role="status"
            >
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-64 w-full" />
              <span className="sr-only">Loading page</span>
            </div>
          }
        >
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
              <Route path="redis" element={<ConsoleRedis />} />
              <Route path="security" element={<ConsoleSecurity />} />
              <Route path="email-settings" element={<ConsoleEmailSettings />} />
              <Route path="data-archive" element={<ConsoleDataArchive />} />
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
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
};

export default App;
