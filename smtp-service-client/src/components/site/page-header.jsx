import React from "react";
import { cn } from "@/lib/utils";

export default function PageHeader({
  eyebrow,
  title,
  description,
  breadcrumb,
  actions,
  center = false,
  fullWidth = false,
  className,
}) {
  return (
    <div
      className={cn(
        "py-8 md:py-10 border-b border-border",
        center && "text-center",
        className
      )}
    >
      <div
        className={cn(
          "mx-auto w-full px-4 sm:px-6 lg:px-8",
          fullWidth ? "max-w-none" : "max-w-7xl"
        )}
      >
        {breadcrumb && <div className="mb-3">{breadcrumb}</div>}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {eyebrow && (
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-2">
                {eyebrow}
              </p>
            )}
            <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground max-w-2xl">
              {title}
            </h1>
            {description && (
              <p className="mt-2.5 text-sm md:text-base text-muted-foreground leading-relaxed max-w-2xl">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
      </div>
    </div>
  );
}
