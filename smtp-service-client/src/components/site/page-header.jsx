import React from "react";
import { cn } from "@/lib/utils";

/**
 * PageHeader — eyebrow label + H1 + optional description + optional breadcrumb slot.
 *
 * Props:
 *   eyebrow      — small mono uppercase label above the title
 *   title        — H1 text (required)
 *   description  — optional subtitle paragraph
 *   breadcrumb   — optional React node (e.g. <Breadcrumb> component)
 *   center       — center-align the text (default false)
 *   className    — wrapper extra classes
 */
export default function PageHeader({
  eyebrow,
  title,
  description,
  breadcrumb,
  center = false,
  className,
}) {
  return (
    <div
      className={cn(
        "py-12 md:py-16 border-b border-border",
        center && "text-center",
        className
      )}
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        {breadcrumb && <div className="mb-4">{breadcrumb}</div>}
        {eyebrow && (
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-3">
            {eyebrow}
          </p>
        )}
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-foreground max-w-2xl">
          {title}
        </h1>
        {description && (
          <p className="mt-4 text-base text-muted-foreground leading-relaxed max-w-xl">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
