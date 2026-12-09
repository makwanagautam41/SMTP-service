import React from "react";
import { cn } from "@/lib/utils";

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
      className: cn("py-10 md:py-14", divider && "border-b border-border", className),
      ...props,
    },
    <div
      className={cn(
        "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8",
        innerClass
      )}
    >
      {children}
    </div>
  );
}
