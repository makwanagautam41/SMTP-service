import React from "react";
import {
  IconAdjustmentsHorizontal,
  IconArrowDown,
  IconArrowUp,
  IconLayoutGrid,
  IconLayoutList,
  IconRotate,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DEFAULT_DASHBOARD_WIDGETS,
  useDashboardPrefsStore,
} from "@/stores/useDashboardPrefsStore";
import { useUpdateDashboardPrefsMutation } from "@/hooks/useDashboardQueries";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

export default function DashboardCustomizer() {
  const layout = useDashboardPrefsStore((s) => s.layout);
  const widgets = useDashboardPrefsStore((s) => s.widgets);
  const updateMutation = useUpdateDashboardPrefsMutation();
  const { getParam, setParams } = useRouteQuery();
  const isOpen = getParam("customize") === "1";

  const persistPrefs = (nextLayout, nextWidgets) => {
    const normalized = nextWidgets.map((w, idx) => ({
      id: w.id,
      enabled: w.enabled,
      order: idx,
    }));
    updateMutation.mutate({
      layout: nextLayout,
      widgets: normalized,
    });
  };

  const toggleWidget = (id) => {
    const nextWidgets = widgets.map((w) =>
      w.id === id ? { ...w, enabled: !w.enabled } : w
    );
    persistPrefs(layout, nextWidgets);
  };

  const moveWidget = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= widgets.length) return;
    const copy = [...widgets];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    persistPrefs(
      layout,
      copy.map((w, i) => ({ ...w, order: i }))
    );
  };

  const handleLayoutChange = (nextLayout) => {
    if (nextLayout === layout) return;
    persistPrefs(nextLayout, widgets);
  };

  const handleReset = () => {
    persistPrefs("grid", DEFAULT_DASHBOARD_WIDGETS);
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) =>
        setParams({ customize: open ? "1" : null }, { replace: !open })
      }
    >
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <IconAdjustmentsHorizontal className="size-4" />
          <span>Customize</span>
        </Button>
      </SheetTrigger>

      <SheetContent side="right" className="w-full sm:max-w-md p-6 flex flex-col">
        <SheetHeader className="px-0 pb-4">
          <SheetTitle>Customize Dashboard</SheetTitle>
          <SheetDescription>
            Choose visible widgets, reorder sections, and set layout density. Changes sync to
            your account.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 flex-1 overflow-y-auto pr-1">
          {/* Layout Mode */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Layout Density
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={layout === "grid" ? "default" : "outline"}
                size="sm"
                onClick={() => handleLayoutChange("grid")}
                className="gap-1.5 justify-start"
              >
                <IconLayoutGrid className="size-4" />
                Grid (Multi-column)
              </Button>
              <Button
                type="button"
                variant={layout === "compact" ? "default" : "outline"}
                size="sm"
                onClick={() => handleLayoutChange("compact")}
                className="gap-1.5 justify-start"
              >
                <IconLayoutList className="size-4" />
                Compact (Stacked)
              </Button>
            </div>
          </div>

          <Separator />

          {/* Widget Visibility & Order */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Widgets &amp; Order
              </p>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleReset}
                disabled={updateMutation.isPending}
                className="gap-1 text-muted-foreground hover:text-foreground"
              >
                <IconRotate className="size-3.5" />
                Reset defaults
              </Button>
            </div>

            <div className="space-y-2">
              {widgets.map((widget, index) => (
                <div
                  key={widget.id}
                  className="rounded-lg border border-border bg-card p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {widget.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                      {widget.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={index === 0 || updateMutation.isPending}
                      onClick={() => moveWidget(index, -1)}
                      aria-label={`Move ${widget.label} up`}
                    >
                      <IconArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={index === widgets.length - 1 || updateMutation.isPending}
                      onClick={() => moveWidget(index, 1)}
                      aria-label={`Move ${widget.label} down`}
                    >
                      <IconArrowDown className="size-3.5" />
                    </Button>
                    <Switch
                      checked={widget.enabled}
                      onCheckedChange={() => toggleWidget(widget.id)}
                      aria-label={`Toggle ${widget.label}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
