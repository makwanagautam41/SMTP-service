import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  IconAlertTriangle,
  IconPlus,
  IconRefresh,
  IconSend,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PageHeader from "@/components/site/page-header";
import StatusPill from "@/components/console/status-pill";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useConsoleCreateIncidentMutation,
  useConsoleIncidentNoteMutation,
  useConsoleIncidentsQuery,
  useConsoleUpdateIncidentMutation,
} from "@/hooks/useConsoleQueries";
import { formatDate, formatNumber } from "@/components/console/format";

const ROLE_ORDER = { user: 0, employee: 1, admin: 2, administrative: 3 };
const SEVERITIES = ["low", "medium", "high", "critical"];
const STATUSES = ["open", "investigating", "mitigated", "resolved"];

export default function ConsoleIncidents() {
  const { role } = useOutletContext();
  const [status, setStatus] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: "", summary: "", severity: "high" });
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState("");

  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleIncidentsQuery({ page, limit: 20, status, severity });
  const createIncident = useConsoleCreateIncidentMutation();
  const updateIncident = useConsoleUpdateIncidentMutation();
  const addNote = useConsoleIncidentNoteMutation();

  const canManage = (ROLE_ORDER[role] ?? 0) >= ROLE_ORDER.admin;

  const submitCreate = async (event) => {
    event.preventDefault();
    try {
      await createIncident.mutateAsync(form);
      setCreateOpen(false);
      setForm({ title: "", summary: "", severity: "high" });
    } catch {
      // The mutation cache surfaces the error; keep the dialog open for edits.
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Incident response"
        title="Incidents"
        description="Track critical failures, mitigation notes, and resolved postmortems. Critical incidents notify every administrator."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <IconRefresh className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {canManage && (
              <Button size="sm" className="gap-1.5" onClick={() => setCreateOpen(true)}>
                <IconPlus className="size-4" />
                Open incident
              </Button>
            )}
          </div>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-4">
        <div className="flex flex-wrap gap-2">
          <Select
            value={status}
            onValueChange={(value) => {
              setPage(1);
              setStatus(value);
            }}
          >
            <SelectTrigger className="w-44" aria-label="Incident status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={severity}
            onValueChange={(value) => {
              setPage(1);
              setSeverity(value);
            }}
          >
            <SelectTrigger className="w-40" aria-label="Incident severity">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All severities</SelectItem>
              {SEVERITIES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Badge variant="outline" className="ml-auto self-center font-mono text-[10px]">
            {formatNumber(data?.total)} incidents
          </Badge>
        </div>

        {isError ? (
          <ErrorState
            description={error?.message || "Unable to load incidents."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading ? (
          <ListSkeleton rows={4} />
        ) : data?.items?.length === 0 ? (
          <EmptyState
            icon={IconAlertTriangle}
            title="No incidents"
            description="No incidents match this filter. Open one if a critical issue is in progress."
            action={
              canManage ? (
                <Button size="sm" className="gap-1.5" onClick={() => setCreateOpen(true)}>
                  <IconPlus className="size-4" />
                  Open incident
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="grid gap-3">
              {data.items.map((incident) => (
                <Card key={incident._id} className="shadow-xs">
                  <CardContent className="p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <StatusPill value={incident.severity} />
                          <StatusPill value={incident.status} />
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {formatDate(incident.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold">{incident.title}</p>
                        <p className="mt-1 line-clamp-2 max-w-3xl text-xs text-muted-foreground">
                          {incident.summary}
                        </p>
                        <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                          opened by {incident.createdByEmail || incident.createdBy?.email || "system"} ·{" "}
                          {(incident.notes || []).length} note(s)
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => {
                          setSelected(incident);
                          setNote("");
                        }}
                      >
                        Manage
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-muted-foreground">
                page {data.page} of {data.pages || 1}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((current) => Math.max(current - 1, 1))}
                  disabled={page <= 1}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((current) => Math.min(current + 1, data.pages || 1))}
                  disabled={page >= (data.pages || 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Open incident</DialogTitle>
            <DialogDescription>
              Critical severity sends an immediate email to every administrator.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCreate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="incident-title">Title</Label>
              <Input
                id="incident-title"
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                placeholder="Email delivery degraded"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="incident-summary">Summary</Label>
              <Textarea
                id="incident-summary"
                value={form.summary}
                onChange={(event) =>
                  setForm((current) => ({ ...current, summary: event.target.value }))
                }
                placeholder="What is happening, who is affected, and current mitigation…"
                rows={5}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Severity</Label>
              <Select
                value={form.severity}
                onValueChange={(value) => setForm((current) => ({ ...current, severity: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITIES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createIncident.isPending}>
                {createIncident.isPending ? "Opening…" : "Open incident"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected && (
            <>
              <SheetHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill value={selected.severity} />
                  <StatusPill value={selected.status} />
                </div>
                <SheetTitle className="text-base">{selected.title}</SheetTitle>
                <SheetDescription className="font-mono text-[11px]">
                  {formatDate(selected.createdAt)} · {selected.createdByEmail}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-4 px-4 pb-6">
                <p className="whitespace-pre-wrap text-xs leading-relaxed">{selected.summary}</p>

                {canManage && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                          Status
                        </Label>
                        <Select
                          value={selected.status}
                          onValueChange={(value) =>
                            updateIncident.mutate(
                              { id: selected._id, payload: { status: value } },
                              {
                                onSuccess: (result) =>
                                  setSelected((current) => ({
                                    ...current,
                                    ...result.incident,
                                  })),
                              },
                            )
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((value) => (
                              <SelectItem key={value} value={value}>
                                {value}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                          Severity
                        </Label>
                        <Select
                          value={selected.severity}
                          onValueChange={(value) =>
                            updateIncident.mutate(
                              { id: selected._id, payload: { severity: value } },
                              {
                                onSuccess: (result) =>
                                  setSelected((current) => ({
                                    ...current,
                                    ...result.incident,
                                  })),
                              },
                            )
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SEVERITIES.map((value) => (
                              <SelectItem key={value} value={value}>
                                {value}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {selected.status !== "resolved" && (
                      <Button
                        variant="outline"
                        className="w-full"
                        disabled={updateIncident.isPending}
                        onClick={() =>
                          updateIncident.mutate(
                            {
                              id: selected._id,
                              payload: { status: "resolved" },
                            },
                            {
                              onSuccess: (result) =>
                                setSelected((current) => ({
                                  ...current,
                                  ...result.incident,
                                })),
                            },
                          )
                        }
                      >
                        {updateIncident.isPending ? "Saving…" : "Mark as resolved"}
                      </Button>
                    )}
                  </>
                )}
                {selected.resolvedAt && (
                  <p className="text-xs text-muted-foreground">
                    Resolved {formatDate(selected.resolvedAt)}
                    {selected.resolvedByEmail ? ` by ${selected.resolvedByEmail}` : ""}
                  </p>
                )}

                <Separator />

                <div className="space-y-2">
                  {(selected.notes || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">No mitigation notes yet.</p>
                  ) : (
                    (selected.notes || []).map((item) => (
                      <div key={item._id} className="rounded-md border border-border p-3">
                        <div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                          <span className="font-mono">{item.authorEmail}</span>
                          <span className="font-mono">{formatDate(item.createdAt)}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-xs leading-relaxed">{item.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="incident-note">Add mitigation note</Label>
                  <Textarea
                    id="incident-note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    rows={3}
                    placeholder="What changed, what is next…"
                  />
                  <Button
                    size="sm"
                    className="w-full gap-1.5"
                    disabled={!note.trim() || addNote.isPending}
                    onClick={() =>
                      addNote.mutate(
                        { id: selected._id, body: note.trim() },
                        {
                          onSuccess: (result) => {
                            setSelected((current) => ({
                              ...current,
                              notes: result.incident.notes,
                            }));
                            setNote("");
                          },
                        },
                      )
                    }
                  >
                    <IconSend className="size-3.5" />
                    {addNote.isPending ? "Adding…" : "Add note"}
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
