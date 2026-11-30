import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * CTABanner — closing call-to-action strip reused across pages.
 *
 * Props:
 *   eyebrow   — small mono label (default "GET STARTED")
 *   title     — headline
 *   body      — body text
 *   primary   — { label, href } for the primary button
 *   secondary — optional { label, href } for the outline button
 *   className — extra wrapper classes
 */
export default function CTABanner({
  eyebrow = "GET STARTED",
  title = "Start sending emails today.",
  body = "Integrate in minutes. No credit card required.",
  primary = { label: "Create free account", href: "/register" },
  secondary,
  className,
}) {
  return (
    <section className={cn("py-16 md:py-24", className)}>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-lg border border-border bg-muted px-8 py-12 md:px-16 md:py-16 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
          <div className="max-w-xl">
            {eyebrow && (
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-3">
                {eyebrow}
              </p>
            )}
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground">
              {title}
            </h2>
            {body && (
              <p className="mt-3 text-base text-muted-foreground leading-relaxed">
                {body}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-3 flex-shrink-0">
            <Button asChild>
              <Link to={primary.href}>
                {primary.label} <ArrowUpRight size={15} />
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
