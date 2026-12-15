import React, { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconClock,
  IconMail,
  IconMessage,
  IconPlus,
  IconSend,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import PageHeader from "@/components/site/page-header";
import StatusPill from "@/components/console/status-pill";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useMyIssuesQuery,
  useMyTicketQuery,
  useMyTicketsQuery,
  useReplyTicketMutation,
} from "@/hooks/useSupportQueries";
import { formatDate, formatRelative } from "@/components/console/format";

const TICKET_STATUSES = ["open", "in_progress", "waiting", "resolved", "closed"];
const STATUS_LABELS = {
  all: "All",
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting",
  resolved: "Resolved",
  closed: "Closed",
};

function newRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `reply-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function Support() {
  const [tab, setTab] = useState("tickets");
  const [status, setStatus] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [reply, setReply] = useState("");
  const replyRequestId = useRef(null);

  // Fetch every ticket once. Switching status tabs filters in memory instead of
  // issuing another request for each tab.
  const ticketsQuery = useMyTicketsQuery({ page: 1, limit: 50 });
  const ticketQuery = useMyTicketQuery(selectedId);
  // The issue log is only needed when its tab is opened.
  const issuesQuery = useMyIssuesQuery(tab === "issues");
  const replyMutation = useReplyTicketMutation(selectedId);

  const ticket = ticketQuery.data?.ticket;
  const tickets = useMemo(
    () => ticketsQuery.data?.items || [],
    [ticketsQuery.data],
  );
  const counts = ticketsQuery.data?.counts || {};
  const visibleTickets = useMemo(
    () => (status === "all" ? tickets : tickets.filter((item) => item.status === status)),
    [tickets, status],
  );

  return (
    <>
      <PageHeader
        eyebrow="Support"
        title="Your requests and issues"
        description="Track ticket status, reply to the team, and see delivery problems or incidents that affect your account."
        actions={
          <Button asChild size="sm" className="gap-1.5">
            <Link to="/contact">
              <IconPlus className="size-4" />
              New request
            </Link>
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={tab} onValueChange={setTab} className="space-y-5">
          <TabsList>
            <TabsTrigger value="tickets">Tickets</TabsTrigger>
            <TabsTrigger value="issues">Issue log</TabsTrigger>
          </TabsList>

          <TabsContent value="tickets" className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={status === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setStatus("all")}
              >
                All
                <span className="ml-1 font-mono text-[10px] opacity-70">
                  {ticketsQuery.data?.total || 0}
                </span>
              </Button>
              {TICKET_STATUSES.map((value) => (
                <Button
                  key={value}
                  variant={status === value ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatus(value)}
                >
                  {STATUS_LABELS[value]}
                  <span className="ml-1 font-mono text-[10px] opacity-70">
                    {counts[value] || 0}
                  </span>
                </Button>
              ))}
            </div>

            {ticketsQuery.isError ? (
              <ErrorState
                description={ticketsQuery.error?.message || "Unable to load your tickets."}
                onRetry={() => ticketsQuery.refetch()}
                retrying={ticketsQuery.isFetching}
              />
            ) : ticketsQuery.isLoading ? (
              <ListSkeleton rows={4} />
            ) : visibleTickets.length === 0 ? (
              <EmptyState
                icon={IconMessage}
                title="No tickets in this view"
                description="Open a request and it will appear here with its status and replies."
                action={
                  <Button asChild size="sm">
                    <Link to="/contact">Contact support</Link>
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-3">
                {visibleTickets.map((item) => (
                  <Card key={item._id} className="shadow-xs">
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <StatusPill value={item.status} />
                          <StatusPill value={item.priority} />
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {item.ticketNumber}
                          </span>
                        </div>
                        <p className="text-sm font-medium">{item.subject}</p>
                        <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-muted-foreground">
                          {item.message}
                        </p>
                        <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                          opened {formatRelative(item.createdAt)} · {item.notes.length} update(s)
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0 gap-1"
                        onClick={() => {
                          setSelectedId(item._id);
                          setReply("");
                          replyRequestId.current = null;
                        }}
                      >
                        Open <IconArrowRight className="size-3.5" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="issues" className="space-y-4">
            {issuesQuery.isError ? (
              <ErrorState
                description={issuesQuery.error?.message || "Unable to load your issue log."}
                onRetry={() => issuesQuery.refetch()}
                retrying={issuesQuery.isFetching}
              />
            ) : issuesQuery.isLoading ? (
              <ListSkeleton rows={4} />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="shadow-xs">
                  <CardHeader className="border-b border-border">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <IconAlertTriangle className="size-4 text-muted-foreground" />
                      Active incidents
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="divide-y divide-border p-0">
                    {(issuesQuery.data?.incidents || []).length === 0 ? (
                      <p className="p-5 text-xs text-muted-foreground">
                        No active incidents are affecting the platform.
                      </p>
                    ) : (
                      issuesQuery.data.incidents.map((incident) => (
                        <div key={incident._id} className="p-3">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <StatusPill value={incident.severity} />
                            <StatusPill value={incident.status} />
                          </div>
                          <p className="text-xs font-medium">{incident.title}</p>
                          <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                            {incident.summary}
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                            {formatDate(incident.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card className="shadow-xs">
                  <CardHeader className="border-b border-border">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <IconMail className="size-4 text-muted-foreground" />
                      Emails needing attention
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="divide-y divide-border p-0">
                    {(issuesQuery.data?.recentEmails || []).length === 0 ? (
                      <p className="p-5 text-xs text-muted-foreground">
                        No failed or pending emails on your account.
                      </p>
                    ) : (
                      issuesQuery.data.recentEmails.map((email) => (
                        <div key={email._id} className="p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-mono text-[11px]">{email.to}</p>
                            <StatusPill value={email.status} />
                          </div>
                          <p className="mt-1 truncate text-xs">{email.subject}</p>
                          {email.lastError && (
                            <p className="mt-1 line-clamp-2 font-mono text-[10px] text-destructive">
                              {email.lastError}
                            </p>
                          )}
                          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                            {formatRelative(email.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card className="shadow-xs lg:col-span-2">
                  <CardHeader className="border-b border-border">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <IconClock className="size-4 text-muted-foreground" />
                      Your recent account events
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="divide-y divide-border p-0">
                    {(issuesQuery.data?.recentLogs || []).length === 0 ? (
                      <p className="p-5 text-xs text-muted-foreground">No account events yet.</p>
                    ) : (
                      issuesQuery.data.recentLogs.map((log) => (
                        <div key={log._id} className="flex items-start gap-3 p-3">
                          <StatusPill value={log.level} />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs">{log.message}</p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {formatDate(log.timestamp)} · {log.category} · {log.path}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <Sheet open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {ticketQuery.isError ? (
            <div className="px-4 pt-6">
              <ErrorState
                description={ticketQuery.error?.message || "Unable to load this ticket."}
                onRetry={() => ticketQuery.refetch()}
                retrying={ticketQuery.isFetching}
              />
            </div>
          ) : ticketQuery.isLoading || !ticket ? (
            <div className="px-4 pt-6">
              <ListSkeleton rows={3} />
            </div>
          ) : (
            <>
              <SheetHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill value={ticket.status} />
                  <StatusPill value={ticket.priority} />
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {ticket.ticketNumber}
                  </Badge>
                </div>
                <SheetTitle className="text-base">{ticket.subject}</SheetTitle>
                <SheetDescription className="font-mono text-[11px]">
                  {formatDate(ticket.createdAt)}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4 px-4 pb-6">
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="whitespace-pre-wrap text-xs leading-relaxed">{ticket.message}</p>
                </div>

                {(ticket.notes || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No replies yet.</p>
                ) : (
                  <div className="space-y-2">
                    {ticket.notes.map((note) => (
                      <div key={note._id} className="rounded-md border border-border p-3">
                        <div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                          <span className="font-mono">{note.authorEmail || "support"}</span>
                          <span className="font-mono">{formatDate(note.createdAt)}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-xs leading-relaxed">{note.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {ticket.resolution && (
                  <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                      Resolution
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed">
                      {ticket.resolution}
                    </p>
                  </div>
                )}

                <Separator />

                {ticket.status === "closed" ? (
                  <p className="text-xs text-muted-foreground">
                    This ticket is closed. Open a new request if you need more help.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="ticket-reply">Reply to the team</Label>
                    <Textarea
                      id="ticket-reply"
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      rows={4}
                      placeholder="Add details, attach a request ID, or confirm the fix…"
                    />
                    <Button
                      size="sm"
                      className="w-full gap-1.5"
                      disabled={!reply.trim() || replyMutation.isPending}
                      onClick={() => {
                        // Reuse the same id while a send is unresolved so a
                        // retry after a timeout cannot create a duplicate note.
                        if (!replyRequestId.current) {
                          replyRequestId.current = newRequestId();
                        }
                        replyMutation.mutate(
                          {
                            body: reply.trim(),
                            clientRequestId: replyRequestId.current,
                          },
                          {
                            onSuccess: () => {
                              replyRequestId.current = null;
                              setReply("");
                              ticketQuery.refetch();
                            },
                          },
                        );
                      }}
                    >
                      <IconSend className="size-3.5" />
                      {replyMutation.isPending ? "Sending…" : "Send reply"}
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
