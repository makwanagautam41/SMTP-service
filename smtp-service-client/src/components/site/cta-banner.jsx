import React from "react";
import { Link } from "react-router-dom";
import { IconArrowUpRight } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function CTABanner({
  eyebrow = "GET STARTED",
  title = "Start sending transactional emails.",
  body = "Configure your SMTP credentials, generate a scoped API key, and stream delivery events in real time.",
  primary = { label: "Create free account", href: "/register" },
  secondary,
  className,
}) {
  return (
    <section className={cn("py-10 md:py-14", className)}>
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-lg border border-border bg-muted/60 px-6 py-8 md:px-12 md:py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl">
            {eyebrow && (
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-2">
                {eyebrow}
              </p>
            )}
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
              {title}
            </h2>
            {body && (
              <p className="mt-2.5 text-sm md:text-base text-muted-foreground leading-relaxed">
                {body}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Button asChild>
              <Link to={primary.href}>
                {primary.label} <IconArrowUpRight className="size-4" />
              </Link>
            </Button>
            {secondary && (
              <Button asChild variant="outline">
                <Link to={secondary.href}>{secondary.label}</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
