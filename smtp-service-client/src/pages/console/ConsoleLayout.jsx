import React, { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  IconActivity,
  IconAlertTriangle,
  IconArchive,
  IconClock,
  IconDatabase,
  IconLayoutDashboard,
  IconLogout,
  IconMail,
  IconMessages,
  IconShieldCheck,
  IconSettings,
  IconTerminal2,
  IconUsers,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { getConsoleToken } from "@/lib/api-client";
import {
  useConsoleHeartbeat,
  useConsoleLogoutMutation,
  useConsoleSessionQuery,
} from "@/hooks/useConsoleQueries";
import { cn } from "@/lib/utils";

const ROLE_ORDER = { user: 0, employee: 1, admin: 2, administrative: 3 };

const NAV = [
  { to: "/console", label: "Overview", icon: IconLayoutDashboard, end: true },
  { to: "/console/users", label: "Users", icon: IconUsers, minRole: "admin" },
  { to: "/console/emails", label: "Email logs", icon: IconMail },
  { to: "/console/support", label: "Support", icon: IconMessages },
  { to: "/console/incidents", label: "Incidents", icon: IconAlertTriangle },
  { to: "/console/redis", label: "Redis", icon: IconDatabase, minRole: "admin" },
  { to: "/console/security", label: "Security", icon: IconShieldCheck },
  { to: "/console/email-settings", label: "Email controls", icon: IconSettings, minRole: "admin" },
  { to: "/console/data-archive", label: "Data archive", icon: IconArchive, minRole: "administrative" },
  { to: "/console/logs", label: "System logs", icon: IconTerminal2 },
  { to: "/console/health", label: "Health", icon: IconActivity },
];

function allowed(role, minRole) {
  if (!minRole) return true;
  return (ROLE_ORDER[role] ?? 0) >= (ROLE_ORDER[minRole] ?? 0);
}

function useCountdown(target) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!target) return null;
  return Math.max(Math.floor((new Date(target).getTime() - now) / 1000), 0);
}

export default function ConsoleLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = getConsoleToken();
  const sessionQuery = useConsoleSessionQuery();
  const logout = useConsoleLogoutMutation();
  useConsoleHeartbeat();

  const session = sessionQuery.data;
  const remaining = useCountdown(session?.expiresAt);
  const absoluteRemaining = useCountdown(session?.absoluteExpiresAt);
  const role = session?.user?.role;

  useEffect(() => {
    if (!token) return;
    if (sessionQuery.isError) {
      navigate("/console/login", { replace: true });
    }
  }, [token, sessionQuery.isError, navigate]);

  useEffect(() => {
    if (remaining === 0 && token) {
      navigate("/console/login", { replace: true });
    }
  }, [remaining, token, navigate]);

  if (!token) {
    return (
      <Navigate
        to={`/console/login?redirect=${encodeURIComponent(location.pathname)}`}
        replace
      />
    );
  }

  if (sessionQuery.isLoading || !session) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const items = NAV.filter((item) => allowed(role, item.minRole));
  const minutes = remaining === null ? null : Math.floor(remaining / 60);
  const seconds = remaining === null ? null : remaining % 60;

  return (
    <div className="border-b border-border bg-muted/20">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 py-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg border border-border bg-background">
              <IconShieldCheck className="size-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold tracking-tight">Admin console</h1>
                <Badge variant="outline" className="font-mono text-[10px] uppercase">
                  {role}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {session.user.email} · short-lived session
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 font-mono text-[10px]">
              <IconClock className="size-3" />
              idle {minutes !== null ? `${minutes}:${String(seconds).padStart(2, "0")}` : "—"}
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              max{" "}
              {absoluteRemaining !== null
                ? `${Math.floor(absoluteRemaining / 60)}:${String(absoluteRemaining % 60).padStart(2, "0")}`
                : "—"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => logout.mutate(undefined, { onSettled: () => navigate("/console/login") })}
              disabled={logout.isPending}
            >
              <IconLogout className="size-3.5" />
              Lock console
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-2 no-scrollbar">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )
              }
            >
              <item.icon className="size-3.5" />
              {item.label}
            </NavLink>
          ))}
          <Separator orientation="vertical" className="mx-1 h-4" />
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            User dashboard
          </Link>
        </div>
      </div>

      <Outlet context={{ session, role }} />
    </div>
  );
}
