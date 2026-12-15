import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  IconArrowUpRight,
  IconCommand,
  IconKey,
  IconLock,
  IconLogout,
  IconMail,
  IconMenu2,
  IconMessage,
  IconMoon,
  IconSearch,
  IconShieldCheck,
  IconSun,
  IconUser,
} from "@tabler/icons-react";
import { useAuthStore, selectUser } from "@/stores/useAuthStore";
import { useUIStore, selectTheme } from "@/stores/useUIStore";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";
import { useLogoutMutation } from "@/hooks/useAuthQueries";
import { usePrefetchDashboard } from "@/hooks/useDashboardQueries";
import { usePrefetchTemplates } from "@/hooks/useTemplateQueries";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";

const PUBLIC_NAV_LINKS = [
  { name: "Docs", href: "/docs" },
  { name: "Templates", href: "/email-template", prefetch: "templates" },
  { name: "SMTPLite", href: "/smtplite" },
  { name: "Contact", href: "/contact" },
];

const AUTH_NAV_LINKS = [
  { name: "Dashboard", href: "/dashboard", prefetch: "dashboard" },
  { name: "API Keys", href: "/apikeys" },
  { name: "App Credentials", href: "/app-credentials" },
  { name: "Support", href: "/support", icon: IconMessage },
];

export default function SiteHeader() {
  const user = useAuthStore(selectUser);
  const theme = useUIStore(selectTheme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const { getParam, setParams } = useRouteQuery();
  const mobileMenuOpen = getParam("menu") === "open";
  const setMobileMenuOpen = (open) =>
    setParams({ menu: open ? "open" : null }, { replace: !open });
  const closeMobileMenu = () => setParams({ menu: null }, { replace: true });

  const logoutMutation = useLogoutMutation();
  const prefetchDashboard = usePrefetchDashboard();
  const prefetchTemplates = usePrefetchTemplates();

  const location = useLocation();
  const navigate = useNavigate();
  const showSearch = location.pathname === "/docs";

  const isActive = (href) => location.pathname === href;

  const handlePrefetch = (prefetchType) => {
    if (prefetchType === "dashboard") prefetchDashboard();
    if (prefetchType === "templates") prefetchTemplates();
  };

  const handleMobileLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate("/", { replace: true });
  };

  const navItems = user
    ? [
        ...PUBLIC_NAV_LINKS,
        ...AUTH_NAV_LINKS,
        ...(user.adminAccess &&
        ["employee", "admin", "administrative"].includes(user.role)
          ? [{ name: "Console", href: "/console" }]
          : []),
      ]
    : PUBLIC_NAV_LINKS;

  return (
    <header className="sticky top-0 z-50 bg-background/95 border-b border-border backdrop-blur-xl">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-4">
          {/* Brand */}
          <Link
            to="/"
            aria-label="SMTPLite home"
            className="inline-flex items-center gap-2.5 shrink-0 no-underline group"
          >
            <span className="grid place-items-center size-7 rounded-md bg-foreground text-background select-none">
              <IconMail className="size-4" />
            </span>
            <span className="text-base font-semibold tracking-tight text-foreground">
              smtplite
            </span>
          </Link>

          {/* Desktop nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 flex-1 justify-center min-w-0"
          >
            {navItems.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                onMouseEnter={() => handlePrefetch(link.prefetch)}
                onFocus={() => handlePrefetch(link.prefetch)}
                className={[
                  "px-3 py-1.5 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors duration-150 no-underline",
                  isActive(link.href)
                    ? "text-foreground bg-muted"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                ].join(" ")}
              >
                {link.name}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {showSearch && (
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:inline-flex gap-2 text-muted-foreground"
                onClick={() => setParams({ search: "open" })}
              >
                <IconSearch className="size-3.5" />
                <span>Search docs</span>
                <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 border border-border rounded text-[10px] font-mono">
                  <IconCommand className="size-2.5" />K
                </kbd>
              </Button>
            )}

            {/* Theme toggle: desktop navbar only */}
            <Button
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex rounded-md"
              aria-label={`Switch theme, currently ${theme}`}
              onClick={toggleTheme}
            >
              {theme === "dark" ? (
                <IconSun className="size-4" />
              ) : (
                <IconMoon className="size-4" />
              )}
            </Button>

            {user ? (
              <Link
                to="/profile"
                className={[
                  "hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium no-underline transition-colors",
                  isActive("/profile")
                    ? "bg-muted text-foreground"
                    : "text-foreground hover:bg-muted/60",
                ].join(" ")}
              >
                <IconUser className="size-3.5 text-muted-foreground" />
                <span className="max-w-[120px] truncate">{user.name || "Profile"}</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden md:inline-block text-[13px] font-medium text-foreground no-underline hover:text-muted-foreground transition-colors px-2"
                >
                  Sign in
                </Link>
                <Button asChild size="sm" className="hidden md:inline-flex">
                  <Link to="/register">
                    Start for free <IconArrowUpRight className="size-3.5" />
                  </Link>
                </Button>
              </>
            )}

            {/* Mobile menu (full-width Sheet, auto-closes on any tap) */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open navigation menu"
                >
                  <IconMenu2 className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-full max-w-none sm:max-w-full p-6 flex flex-col"
              >
                <SheetHeader className="pb-4 px-0">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Navigation
                  </span>
                  <SheetTitle className="text-xl tracking-tight">SMTPLite</SheetTitle>
                </SheetHeader>

                <nav className="flex flex-col flex-1 overflow-y-auto">
                  {[
                    ...PUBLIC_NAV_LINKS,
                    ...(user
                      ? [
                          { name: "Dashboard", href: "/dashboard", prefetch: "dashboard" },
                          { name: "API Keys", href: "/apikeys", icon: IconKey },
                          { name: "App Credentials", href: "/app-credentials", icon: IconLock },
                          { name: "Support", href: "/support", icon: IconMessage },
                          { name: "Profile", href: "/profile", icon: IconUser },
                          ...(user.adminAccess &&
                          ["employee", "admin", "administrative"].includes(user.role)
                            ? [{ name: "Console", href: "/console", icon: IconShieldCheck }]
                            : []),
                        ]
                      : []),
                  ].map((link) => (
                    <Link
                      key={link.href}
                      to={link.href}
                      onClick={(e) => {
                        handlePrefetch(link.prefetch);
                        if (location.pathname === link.href) {
                          e.preventDefault();
                          closeMobileMenu();
                        }
                      }}
                      className={[
                        "flex justify-between items-center py-3.5 text-base no-underline border-b border-border last:border-0 transition-colors",
                        isActive(link.href)
                          ? "text-foreground font-semibold"
                          : "text-muted-foreground hover:text-foreground",
                      ].join(" ")}
                    >
                      <span>{link.name}</span>
                      <IconArrowUpRight className="size-4 text-muted-foreground" />
                    </Link>
                  ))}
                </nav>

                <div className="pt-4 flex flex-col gap-2.5">
                  <Separator className="mb-1" />
                  <Button
                    variant="outline"
                    onClick={() => {
                      toggleTheme();
                      closeMobileMenu();
                    }}
                    className="w-full justify-start gap-2"
                  >
                    {theme === "dark" ? (
                      <IconSun className="size-4" />
                    ) : (
                      <IconMoon className="size-4" />
                    )}
                    Switch to {theme === "dark" ? "light" : "dark"} mode
                  </Button>

                  {user ? (
                    <Button
                      variant="secondary"
                      className="w-full justify-start gap-2 text-destructive"
                      onClick={handleMobileLogout}
                      disabled={logoutMutation.isPending}
                    >
                      <IconLogout className="size-4" />
                      Sign out
                    </Button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <Button asChild variant="outline" className="w-full">
                        <Link
                          to="/login"
                          onClick={(e) => {
                            if (location.pathname === "/login") {
                              e.preventDefault();
                              closeMobileMenu();
                            }
                          }}
                        >
                          Sign in
                        </Link>
                      </Button>
                      <Button asChild className="w-full">
                        <Link
                          to="/register"
                          onClick={(e) => {
                            if (location.pathname === "/register") {
                              e.preventDefault();
                              closeMobileMenu();
                            }
                          }}
                        >
                          Create account
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
