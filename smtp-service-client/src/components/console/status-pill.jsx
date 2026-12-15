import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONES = {
  sent: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  resolved: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  closed: "border-border bg-muted text-muted-foreground",
  ok: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  failed: "border-destructive/30 bg-destructive/10 text-destructive",
  suppressed: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
  critical: "border-destructive/40 bg-destructive/15 text-destructive",
  urgent: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400",
  high: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400",
  warn: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  medium: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  pending: "border-border bg-muted text-muted-foreground",
  sending: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  open: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  in_progress: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  investigating: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  waiting: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  mitigated: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  low: "border-border bg-muted text-muted-foreground",
  info: "border-border bg-muted text-muted-foreground",
  debug: "border-border bg-muted text-muted-foreground",
  administrative: "border-foreground/20 bg-foreground text-background",
  admin: "border-foreground/20 bg-foreground/80 text-background",
  employee: "border-border bg-muted text-foreground",
  user: "border-border bg-muted text-muted-foreground",
};

export default function StatusPill({ value, className, dot = false }) {
  const tone = TONES[value] || "border-border bg-muted text-muted-foreground";
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-mono text-[10px] uppercase tracking-wide", tone, className)}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {String(value || "unknown").replaceAll("_", " ")}
    </Badge>
  );
}
