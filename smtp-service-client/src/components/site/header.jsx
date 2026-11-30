import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  Command,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";

const NAV_LINKS = [
  { name: "Docs", href: "/docs" },
  { name: "Templates", href: "/email-template" },
  { name: "Quick start", href: "/quick-start" },
];

export default function SiteHeader() {
  const { user, handleLogout } = useAuth();
  const { theme, toggleTheme, setIsSearchOpen } = useTheme();
  const location = useLocation();
  const showSearch = location.pathname === "/docs";

  const isActive = (href) => location.pathname === href;

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-background/95 border-b border-border backdrop-blur-xl">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-6">
          {/* Brand */}
          <Link
            to="/"
            aria-label="SMTPLite home"
            className="inline-flex items-center gap-2.5 flex-shrink-0 no-underline group"
          >
            <span className="grid place-items-center w-8 h-8 rounded-[9px_9px_9px_3px] bg-foreground text-background text-[15px] font-black tracking-tighter select-none">
              S<span className="font-light">.</span>
            </span>
            <span className="text-[17px] font-bold tracking-tight text-foreground">
              smtp<span className="text-muted-foreground font-normal">lite</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1 flex-1 justify-center">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={[
                  "px-3 py-1.5 rounded-full text-[13px] font-medium border transition-colors duration-150 no-underline",
                  isActive(link.href)
                    ? "text-foreground bg-muted border-border"
                    : "text-muted-foreground border-transparent hover:text-foreground hover:bg-muted hover:border-border",
                ].join(" ")}
              >
                {link.name}
              </Link>
            ))}
            {user && (
              <Link
                to="/dashboard"
                className={[
                  "px-3 py-1.5 rounded-full text-[13px] font-medium border transition-colors duration-150 no-underline",
                  isActive("/dashboard")
                    ? "text-foreground bg-muted border-border"
                    : "text-muted-foreground border-transparent hover:text-foreground hover:bg-muted hover:border-border",
                ].join(" ")}
              >
                Dashboard
              </Link>
            )}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {showSearch && (
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:inline-flex gap-2 text-muted-foreground"
                onClick={() => setIsSearchOpen(true)}
              >
                <Search size={14} />
                <span>Search docs</span>
                <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 border border-border rounded text-[10px] font-mono">
                  <Command size={10} />K
                </kbd>
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              aria-label={`Switch theme, currently ${theme}`}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </Button>

            {user ? (
              <>
                <Link
                  to="/profile"
                  className="hidden md:inline-flex items-center gap-1 text-[13px] font-medium text-foreground no-underline hover:text-muted-foreground transition-colors"
                >
                  {user.name || "Account"}
                  <ArrowUpRight size={12} />
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  className="hidden md:inline-flex"
                  onClick={handleLogout}
                >
                  <LogOut size={14} />
                  Sign out
                </Button>
              </>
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
                    Start for free <ArrowUpRight size={14} />
                  </Link>
                </Button>
              </>
            )}

            {/* Mobile menu */}
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu size={16} />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72 p-6">
                <SheetHeader className="pb-6">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    SMTP / LITE
                  </span>
                  <SheetTitle className="text-2xl tracking-tight">Navigate</SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col">
                  {[
                    ...NAV_LINKS,
                    ...(user
                      ? [
                          { name: "Dashboard", href: "/dashboard" },
                          { name: "API keys", href: "/apikeys" },
                          { name: "App credentials", href: "/app-credentials" },
                          { name: "Profile", href: "/profile" },
                        ]
                      : []),
                  ].map((link) => (
                    <Link
                      key={link.href}
                      to={link.href}
                      className="flex justify-between items-center py-4 text-base text-foreground no-underline border-b border-border last:border-0 hover:text-muted-foreground transition-colors"
                    >
                      {link.name}
                      <ArrowUpRight size={14} className="text-muted-foreground" />
                    </Link>
                  ))}
                </nav>
                <div className="mt-auto pt-6 flex flex-col gap-2.5">
                  <Separator className="mb-2" />
                  <Button variant="outline" onClick={toggleTheme} className="w-full justify-start gap-2">
                    {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
                    Switch to {theme === "dark" ? "light" : "dark"} mode
                  </Button>
                  {user ? (
                    <Button
                      variant="secondary"
                      className="w-full justify-start gap-2"
                      onClick={handleLogout}
                    >
                      <LogOut size={15} />
                      Sign out
                    </Button>
                  ) : (
                    <Button asChild className="w-full">
                      <Link to="/register">
                        Create account <ArrowUpRight size={14} />
                      </Link>
                    </Button>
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
