import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function StatCard({ label, value, hint, icon: Icon, tone, loading }) {
  return (
    <Card className="shadow-xs">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {label}
          </p>
          {Icon && <Icon className="size-4 text-muted-foreground" />}
        </div>
        {loading ? (
          <Skeleton className="mt-3 h-8 w-20" />
        ) : (
          <p className={cn("mt-2 text-2xl font-semibold tracking-tight", tone)}>{value}</p>
        )}
        {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
