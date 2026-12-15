import React, { useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import {
  IconArrowLeft,
  IconCheck,
  IconMessage,
  IconSend,
  IconUserPlus,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PageHeader from "@/components/site/page-header";
import StatusPill from "@/components/console/status-pill";
import { ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useConsoleResolveTicketMutation,
  useConsoleTicketNoteMutation,
  useConsoleTicketQuery,
  useConsoleUpdateTicketMutation,
} from "@/hooks/useConsoleQueries";
import { formatDate } from "@/components/console/format";

const ROLE_ORDER = { user: 0, employee: 1, admin: 2, administrative: 3 };
const STATUSES = ["open", "in_progress", "waiting", "resolved", "closed"];
const PRIORITIES = ["low", "normal", "high", "urgent", "critical"];

export default function ConsoleSupportDetail() {
  const { id } = useParams();
  const { role, session } = useOutletContext();
  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleTicketQuery(id);
  const updateTicket = useConsoleUpdateTicketMutation(id);
  const addNote = useConsoleTicketNoteMutation(id);
  const resolveTicket = useConsoleResolveTicketMutation(id);

  const [note, setNote] = useState("");
  const [internal, setInternal] = useState(true);
  const [resolution, setResolution] = useState("");

  const ticket = data?.ticket;
  const canManage = (ROLE_ORDER[role] ?? 0) >= ROLE_ORDER.admin;

  return (
    <>
      <PageHeader
        eyebrow={ticket?.ticketNumber || "Support ticket"}
        title={ticket?.subject || "Ticket detail"}
        description={
          ticket
            ? `${ticket.name} · ${ticket.email} · opened ${formatDate(ticket.createdAt)}`
            : undefined
        }
        actions={
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link to="/console/support">
              <IconArrowLeft className="size-3.5" />
              Queue
            </Link>
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {isError ? (
          <ErrorState
            description={error?.message || "Unable to load this ticket."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading || !ticket ? (
          <ListSkeleton rows={5} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-4">
              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">Conversation</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="rounded-lg border border-border bg-muted/30 p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-[10px] uppercase">
                        requester
                      </Badge>
                      <StatusPill value={ticket.category} />
                      <StatusPill value={ticket.priority} />
                      <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                        {formatDate(ticket.createdAt)}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{ticket.message}</p>
                  </div>

                  {(ticket.notes || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">No follow-up notes yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {(ticket.notes || []).map((item) => (
                        <div
                          key={item._id}
                          className={`rounded-lg border p-3 ${
                            item.internal
                              ? "border-border bg-muted/40"
                              : "border-border bg-background"
                          }`}
                        >
                          <div className="mb-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                            <span className="font-mono">{item.authorEmail || "system"}</span>
                            {item.authorRole && <StatusPill value={item.authorRole} />}
                            {item.internal && (
                              <Badge variant="outline" className="font-mono text-[9px] uppercase">
                                internal
                              </Badge>
                            )}
                            <span className="ml-auto font-mono">{formatDate(item.createdAt)}</span>
                          </div>
                          <p className="whitespace-pre-wrap text-xs leading-relaxed">{item.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <Separator />

                  <div className="space-y-2">
                    <Label htmlFor="ticket-note">Add a note or reply</Label>
                    <Textarea
                      id="ticket-note"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Internal triage note or customer-visible update…"
                      rows={4}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Switch
                          id="note-internal"
                          checked={internal}
                          onCheckedChange={setInternal}
                        />
                        <Label htmlFor="note-internal" className="text-xs text-muted-foreground">
                          Internal note (hidden from user)
                        </Label>
                      </div>
                      <Button
                        size="sm"
                        className="gap-1.5"
                        disabled={!note.trim() || addNote.isPending}
                        onClick={() =>
                          addNote.mutate(
                            { body: note.trim(), internal },
                            { onSuccess: () => setNote("") },
                          )
                        }
                      >
                        <IconSend className="size-3.5" />
                        {addNote.isPending ? "Adding…" : "Add note"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {ticket.resolution && (
                <Card className="border-emerald-500/30 shadow-xs">
                  <CardHeader className="border-b border-emerald-500/20">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <IconCheck className="size-4 text-emerald-600" />
                      Resolution
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <p className="whitespace-pre-wrap text-xs leading-relaxed">{ticket.resolution}</p>
                    <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                      resolved {formatDate(ticket.resolvedAt)}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>

            <aside className="space-y-4">
              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">Ticket state</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  <div className="space-y-1">
                    <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Status
                    </Label>
                    <Select
                      value={ticket.status}
                      onValueChange={(value) => updateTicket.mutate({ status: value })}
                      disabled={!canManage}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {value.replaceAll("_", " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Priority
                    </Label>
                    <Select
                      value={ticket.priority}
                      onValueChange={(value) => updateTicket.mutate({ priority: value })}
                      disabled={!canManage}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PRIORITIES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="rounded-md border border-border p-2 text-[11px]">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Assignee
                    </p>
                    <p className="mt-1">{ticket.assignedTo?.email || "Unassigned"}</p>
                  </div>

                  {canManage && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full gap-1.5"
                      disabled={updateTicket.isPending}
                      onClick={() => updateTicket.mutate({ assignedTo: session.user._id })}
                    >
                      <IconUserPlus className="size-3.5" />
                      Assign to me
                    </Button>
                  )}
                </CardContent>
              </Card>

              {canManage && ticket.status !== "resolved" && (
                <Card className="shadow-xs">
                  <CardHeader className="border-b border-border">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <IconMessage className="size-4 text-muted-foreground" />
                      Resolve ticket
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-4">
                    <Textarea
                      value={resolution}
                      onChange={(event) => setResolution(event.target.value)}
                      placeholder="Explain the fix. This is emailed to the customer."
                      rows={4}
                    />
                    <Button
                      size="sm"
                      className="w-full gap-1.5"
                      disabled={!resolution.trim() || resolveTicket.isPending}
                      onClick={() =>
                        resolveTicket.mutate(resolution.trim(), {
                          onSuccess: () => setResolution(""),
                        })
                      }
                    >
                      <IconCheck className="size-3.5" />
                      {resolveTicket.isPending ? "Resolving…" : "Resolve and notify"}
                    </Button>
                  </CardContent>
                </Card>
              )}

              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">Context</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-4 text-[11px]">
                  {[
                    ["Ticket", ticket.ticketNumber],
                    ["Requester", ticket.name],
                    ["Email", ticket.email],
                    ["User ID", ticket.user?._id || "anonymous"],
                    ["Category", ticket.category],
                    ["Created", formatDate(ticket.createdAt)],
                    ["Updated", formatDate(ticket.updatedAt)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-3">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="max-w-[180px] break-all text-right font-mono">{String(value)}</span>
                    </div>
                  ))}
                  {ticket.relatedIncident && (
                    <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2">
                      <p className="text-[10px] uppercase tracking-widest text-destructive">
                        Linked incident
                      </p>
                      <p className="mt-1 text-[11px]">
                        {ticket.relatedIncident.title} · {ticket.relatedIncident.status}
                      </p>
                    </div>
                  )}
                  {ticket.user?._id && (
                    <Button asChild variant="outline" size="sm" className="mt-1 w-full">
                      <Link to={`/console/users/${ticket.user._id}`}>Inspect account</Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
