import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  User,
  Mail,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  KeyRound,
  LockKeyhole,
  ArrowUpRight,
  ChevronRight,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import PageHeader from "@/components/site/page-header";
import ApiKeys from "./ApiKeys";
import AppCredentials from "./AppCredentials";

function AccountDetails({ user }) {
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base font-semibold">Account details</CardTitle>
            <CardDescription>Your verified sending identity and account credentials.</CardDescription>
          </div>
          <ShieldCheck className="text-emerald-500 shrink-0" size={22} />
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <div className="p-4 rounded-lg border border-border bg-muted/30">
          <div className="flex items-center gap-2 text-muted-foreground">
            <User size={15} />
            <span className="font-mono text-[10px] uppercase tracking-wider font-semibold">Full name</span>
          </div>
          <p className="font-semibold text-sm text-foreground mt-2">{user.name || "—"}</p>
        </div>

        <div className="p-4 rounded-lg border border-border bg-muted/30">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail size={15} />
            <span className="font-mono text-[10px] uppercase tracking-wider font-semibold">Email address</span>
          </div>
          <p className="font-semibold text-sm text-foreground mt-2 break-all">{user.email || "—"}</p>
        </div>

        <p className="sm:col-span-2 text-xs text-muted-foreground mt-1">
          Your account is verified and ready to dispatch live messages.
        </p>
      </CardContent>
    </Card>
  );
}

export default function Profile() {
  const { user, loading, handleLogout } = useAuth();
  const [activeSection, setActiveSection] = useState("account");
  const [mobileOpenSection, setMobileOpenSection] = useState(null);

  // Lock body scroll when mobile popup is open
  useEffect(() => {
    if (mobileOpenSection) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [mobileOpenSection]);

  // Handle ESC key to dismiss mobile popup
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMobileOpenSection(null);
      }
    };
    if (mobileOpenSection) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [mobileOpenSection]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="animate-pulse text-sm text-muted-foreground">Loading profile…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-background px-4">
        <Card className="p-8 text-center max-w-sm">
          <p className="text-sm text-muted-foreground mb-4">You are not logged in.</p>
          <Button asChild size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
        </Card>
      </div>
    );
  }

  const sections = [
    {
      id: "account",
      label: "Account",
      description: "Personal details",
      icon: User,
      panel: <AccountDetails user={user} />,
    },
    {
      id: "api-keys",
      label: "API keys",
      description: "Access and usage",
      icon: KeyRound,
      panel: (
        <div className="rounded-lg border border-border bg-card p-4 sm:p-6 shadow-xs">
          <ApiKeys embedded />
        </div>
      ),
    },
    {
      id: "smtp-credentials",
      label: "SMTP credentials",
      description: "Sending identity",
      icon: LockKeyhole,
      panel: (
        <div className="rounded-lg border border-border bg-card p-4 sm:p-6 shadow-xs">
          <AppCredentials embedded />
        </div>
      ),
    },
  ];

  // Mobile other options: exclude "account" since profile details are already directly visible
  const mobileOtherOptions = sections.filter((s) => s.id !== "account");
  const activeMobileConfig = sections.find((s) => s.id === mobileOpenSection);
  const currentSection = sections.find((s) => s.id === activeSection) || sections[0];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHeader
        eyebrow="Workspace settings"
        title="Profile & Settings"
        description="Manage your account profile, API access keys, and SMTP credentials in one place."
      />

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
        {/* =========================================================================
            MOBILE VIEW (lg:hidden):
            - Profile / Account details are directly visible on the page (no redundant
              "Profile" option button).
            - Other options ("API keys", "SMTP credentials") open a smooth bottom sheet
              popup with spring animation.
            ========================================================================= */}
        <div className="block lg:hidden space-y-6">
          {/* User profile lockup */}
          <div className="p-4 rounded-xl border border-border bg-card shadow-xs flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-foreground text-background flex items-center justify-center font-bold text-xl shrink-0 overflow-hidden">
              {user.profilePic ? (
                <img src={user.profilePic} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                user.name?.charAt(0)?.toUpperCase() || "U"
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-base text-foreground truncate">{user.name}</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Verified
                </span>
              </div>
              <p className="text-xs text-muted-foreground truncate font-mono mt-0.5">{user.email}</p>
            </div>
          </div>

          {/* Account Details - visible directly */}
          <AccountDetails user={user} />

          {/* Other Options (API Keys, SMTP Credentials) - open smooth bottom popup */}
          <div className="space-y-2.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground px-1">
              Settings &amp; Credentials
            </p>
            <div className="grid gap-2.5">
              {mobileOtherOptions.map(({ id, label, description, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMobileOpenSection(id)}
                  className="w-full text-left p-3.5 rounded-xl border border-border bg-card shadow-xs hover:border-foreground/30 active:scale-[0.99] transition-all flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-foreground shrink-0 border border-border">
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-foreground leading-tight">{label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                    <span className="font-mono text-[11px]">Manage</span>
                    <ChevronRight size={15} />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Bottom Navigation & Actions */}
          <div className="pt-2 space-y-2">
            <Button asChild variant="outline" className="w-full justify-center gap-2">
              <Link to="/dashboard">
                <LayoutDashboard size={14} /> Go to Dashboard
              </Link>
            </Button>
            <Button
              variant="ghost"
              onClick={handleLogout}
              className="w-full justify-center gap-2 text-xs text-muted-foreground hover:text-destructive"
            >
              <LogOut size={14} /> Sign out
            </Button>
          </div>
        </div>

        {/* =========================================================================
            DESKTOP VIEW (hidden lg:grid):
            - Kept exactly as it is: sidebar with all 3 options + right content pane
            ========================================================================= */}
        <div className="hidden lg:grid lg:grid-cols-[260px_minmax(0,1fr)] gap-8 items-start">
          {/* Sidebar */}
          <aside className="rounded-lg border border-border bg-card p-4 shadow-xs lg:sticky lg:top-20 space-y-4">
            {/* User lockup */}
            <div className="p-4 rounded-md border border-border bg-muted/40">
              <div className="w-12 h-12 rounded-lg bg-foreground text-background flex items-center justify-center font-bold text-lg mb-3">
                {user.profilePic ? (
                  <img src={user.profilePic} alt={user.name} className="w-full h-full object-cover rounded-lg" />
                ) : (
                  user.name?.charAt(0)?.toUpperCase() || "U"
                )}
              </div>
              <h2 className="font-semibold text-sm text-foreground truncate">{user.name}</h2>
              <p className="text-xs text-muted-foreground truncate font-mono mt-0.5">{user.email}</p>
              <div className="inline-flex items-center gap-1.5 mt-2.5 text-[11px] text-muted-foreground font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Verified account
              </div>
            </div>

            {/* Nav links */}
            <nav aria-label="Profile settings" className="space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground px-2 py-1">
                Settings
              </p>
              {sections.map(({ id, label, description, icon: Icon }) => {
                const isSelected = currentSection.id === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveSection(id)}
                    className={`w-full text-left p-2.5 rounded-md text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-foreground text-background"
                        : "text-foreground hover:bg-muted"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon size={15} />
                      <div>
                        <p className="leading-tight font-semibold">{label}</p>
                        <p className={`text-[10px] ${isSelected ? "text-background/70" : "text-muted-foreground"}`}>
                          {description}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight size={13} className={isSelected ? "text-background/70" : "text-muted-foreground"} />
                  </button>
                );
              })}
            </nav>

            <Separator />

            {/* Bottom actions */}
            <div className="space-y-1 pt-1">
              <Button asChild variant="ghost" size="sm" className="w-full justify-start gap-2 text-xs text-muted-foreground hover:text-foreground">
                <Link to="/dashboard">
                  <LayoutDashboard size={14} /> Dashboard
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="w-full justify-start gap-2 text-xs text-muted-foreground hover:text-destructive"
              >
                <LogOut size={14} /> Sign out
              </Button>
            </div>
          </aside>

          {/* Main content pane */}
          <div className="min-w-0 space-y-4">
            <div className="pb-3 border-b border-border">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Workspace / Settings
              </span>
              <h2 className="text-xl font-semibold tracking-tight text-foreground mt-1">
                {currentSection.label}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {currentSection.description}
              </p>
            </div>

            {currentSection.panel}
          </div>
        </div>
      </div>

      {/* =========================================================================
          MOBILE BOTTOM POPUP DRAWER (Smooth animated bottom sheet)
          ========================================================================= */}
      <AnimatePresence>
        {mobileOpenSection && activeMobileConfig && (
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={() => setMobileOpenSection(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              aria-hidden="true"
            />

            {/* Bottom Sheet Drawer */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              className="relative z-10 w-full max-h-[88vh] rounded-t-2xl border-t border-border bg-background shadow-2xl flex flex-col overflow-hidden"
              role="dialog"
              aria-modal="true"
              aria-label={activeMobileConfig.label}
            >
              {/* Grab / drag handle */}
              <div className="pt-3 pb-1 flex justify-center cursor-grab active:cursor-grabbing">
                <div className="w-10 h-1.5 rounded-full bg-muted-foreground/30" />
              </div>

              {/* Popup Header */}
              <div className="px-5 py-3 border-b border-border flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center text-foreground border border-border shrink-0">
                    <activeMobileConfig.icon size={16} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-foreground truncate">
                      {activeMobileConfig.label}
                    </h3>
                    <p className="text-xs text-muted-foreground truncate">
                      {activeMobileConfig.description}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileOpenSection(null)}
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground shrink-0"
                  aria-label="Close sheet"
                >
                  <X size={16} />
                </Button>
              </div>

              {/* Popup Content */}
              <div className="p-4 overflow-y-auto flex-1 overscroll-contain">
                {activeMobileConfig.panel}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </main>
  );
}
