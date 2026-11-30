import React from "react";
import { cn } from "@/lib/utils";

/**
 * Section wrapper — applies the standard container, vertical padding,
 * and an optional 1px border-b divider between sections.
 *
 * Props:
 *   as          — rendered element (default "section")
 *   divider     — adds border-b (default true)
 *   className   — extra classes on the outer element
 *   innerClass  — extra classes on the inner container div
 *   children
 */
export default function Section({
  as: Tag = "section",
  divider = true,
  className,
  innerClass,
  children,
  ...props
}) {
  return React.createElement(
    Tag,
    {
      className: cn("py-16 md:py-24", divider && "border-b border-border", className),
      ...props,
    },
    <div
      className={cn(
        "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8",
        innerClass
      )}
    >
      {children}
    </div>
  );
}
