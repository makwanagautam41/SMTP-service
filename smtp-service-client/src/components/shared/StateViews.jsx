import React from "react";
import { IconAlertCircle, IconInbox, IconRefresh } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function EmptyState({
  icon: Icon = IconInbox,
  title = "Nothing here yet",
  description = "No items match your current view.",
  action,
  className = "",
}) {
  return (
    <Card className={`shadow-xs ${className}`}>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
          <Icon className="size-5" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description && (
          <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
            {description}
          </p>
        )}
        {action && <div className="mt-4">{action}</div>}
      </CardContent>
    </Card>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description = "Something went wrong while fetching this view.",
  onRetry,
  retrying = false,
  className = "",
}) {
  return (
    <Card className={`border-destructive/30 shadow-xs ${className}`}>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/10 text-destructive">
          <IconAlertCircle className="size-5" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            disabled={retrying}
            className="mt-4 gap-1.5"
          >
            <IconRefresh className={`size-4 ${retrying ? "animate-spin" : ""}`} />
            {retrying ? "Retrying..." : "Retry"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function ListSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-3" aria-label="Loading items">
      {Array.from({ length: rows }).map((_, idx) => (
        <Card key={idx} className="p-4 shadow-xs">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-64" />
            </div>
            <Skeleton className="h-8 w-20" />
          </div>
        </Card>
      ))}
    </div>
  );
}

export function PageLoadingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6" aria-label="Loading page">
      <div className="space-y-2 border-b border-border pb-6">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <ListSkeleton rows={4} />
    </div>
  );
}
