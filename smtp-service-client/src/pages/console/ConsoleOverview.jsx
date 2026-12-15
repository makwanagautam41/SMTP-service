import React from "react";
import { Link } from "react-router-dom";
import {
  IconActivity,
  IconAlertTriangle,
  IconArrowRight,
  IconDatabase,
  IconKey,
  IconMail,
  IconMessages,
  IconRefresh,
  IconServer,
  IconShieldCheck,
  IconTemplate,
  IconUsers,
  IconWaveSine,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageHeader from "@/components/site/page-header";
import StatCard from "@/components/console/stat-card";
import StatusPill from "@/components/console/status-pill";
import { ErrorState } from "@/components/shared/StateViews";
import { useConsoleOverviewQuery } from "@/hooks/useConsoleQueries";
import {
  formatDate,
  formatDuration,
  formatNumber,
  formatRelative,
} from "@/components/console/format";

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  );
}

function HealthDot({ ok }) {
  return (
    <span
      className={`inline-block size-2 rounded-full ${ok ? "bg-emerald-500" : "bg-destructive"}`}
      aria-label={ok ? "healthy" : "degraded"}
    />
  );
}

export default function ConsoleOverview() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleOverviewQuery();
  const overview = data?.overview;

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="System overview"
        description="Live delivery, account, support, and infrastructure signals from both SMTP services."
        actions={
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
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {isError ? (
          <ErrorState
            title="Overview unavailable"
            description={error?.message || "The console could not load system metrics."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading || !overview ? (
          <OverviewSkeleton />
        ) : (
          <div className="space-y-8">
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                label="Total users"
                value={formatNumber(overview.counts.users)}
                hint={`${formatNumber(overview.counts.verifiedUsers)} verified · ${formatNumber(overview.counts.newUsers)} new in 24h`}
                icon={IconUsers}
              />
              <StatCard
                label="Emails"
                value={formatNumber(overview.emails.total)}
                hint={`${formatNumber(overview.emails.sent)} sent · ${formatNumber(overview.emails.failed)} failed`}
                icon={IconMail}
              />
              <StatCard
                label="Open incidents"
                value={formatNumber(overview.counts.openIncidents)}
                hint={`${formatNumber(overview.counts.tickets)} support tickets`}
                icon={IconAlertTriangle}
                tone={overview.counts.openIncidents > 0 ? "text-destructive" : undefined}
              />
              <StatCard
                label="Console operators"
                value={formatNumber(overview.counts.adminUsers)}
                hint={`${formatNumber(overview.counts.apiKeys)} API keys · ${formatNumber(overview.counts.credentials)} credentials`}
                icon={IconShieldCheck}
              />
            </section>

            <section className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-xs lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <IconActivity className="size-4 text-muted-foreground" />
                    Live infrastructure
                  </CardTitle>
                  <Button asChild variant="ghost" size="sm" className="gap-1 text-xs">
                    <Link to="/console/health">
                      Details <IconArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="grid gap-3 pt-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium">User API</span>
                      <HealthDot ok={overview.health.userServer?.ok} />
                    </div>
                    <dl className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                      <div className="flex justify-between">
                        <dt>Database</dt>
                        <dd className="font-mono">{overview.health.userServer?.database}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>DB latency</dt>
                        <dd className="font-mono">
                          {overview.health.userServer?.databaseLatencyMs ?? "—"} ms
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Redis</dt>
                        <dd className="font-mono">
                          {overview.health.userServer?.redis?.ping?.backend || "unavailable"}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Uptime</dt>
                        <dd className="font-mono">
                          {formatDuration(overview.health.userServer?.uptimeSeconds)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium">Email service</span>
                      <HealthDot ok={overview.health.emailService?.ok} />
                    </div>
                    <dl className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                      <div className="flex justify-between">
                        <dt>Status</dt>
                        <dd className="font-mono">
                          {overview.health.emailService?.status || "unreachable"}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Latency</dt>
                        <dd className="font-mono">
                          {overview.health.emailService?.latencyMs ?? "—"} ms
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>SMTP queue</dt>
                        <dd className="font-mono">
                          {formatNumber(overview.emails.pending)} queued
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Failed</dt>
                        <dd className="font-mono">{formatNumber(overview.emails.failed)}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-lg border border-border p-3 sm:col-span-2">
                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <IconDatabase className="size-3.5" /> queue
                        <strong className="font-mono text-foreground">
                          {formatNumber(overview.emails.pending)}
                        </strong>
                        pending
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <IconWaveSine className="size-3.5" /> sending
                        <strong className="font-mono text-foreground">
                          {formatNumber(overview.emails.sending)}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <IconServer className="size-3.5" /> system mail
                        <strong className="font-mono text-foreground">
                          {formatNumber(
                            Object.values(overview.emails.system || {}).reduce(
                              (sum, value) => sum + value,
                              0,
                            ),
                          )}
                        </strong>
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">24-hour log volume</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  {["critical", "error", "warn", "info", "debug"].map((level) => {
                    const count = overview.logs.byLevel[level] || 0;
                    const total = Object.values(overview.logs.byLevel).reduce(
                      (sum, value) => sum + value,
                      0,
                    );
                    const pct = total ? Math.round((count / total) * 100) : 0;
                    return (
                      <div key={level} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <StatusPill value={level} />
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {formatNumber(count)} · {pct}%
                          </span>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-foreground/70"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <Button asChild variant="outline" size="sm" className="w-full gap-1.5">
                    <Link to="/console/logs">
                      Open system logs <IconArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            </section>

            <section className="grid gap-4 lg:grid-cols-2">
              <Card className="shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border">
                  <CardTitle className="text-sm">Top accounts by email volume</CardTitle>
                  <Button asChild variant="ghost" size="sm" className="text-xs">
                    <Link to="/console/users">All users</Link>
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Account</TableHead>
                        <TableHead className="text-right">Sent</TableHead>
                        <TableHead className="text-right">Failed</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {overview.topAccounts.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">
                            No email activity yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        overview.topAccounts.map((account) => (
                          <TableRow key={String(account._id)}>
                            <TableCell>
                              <p className="text-xs font-medium">{account.name || "Unknown"}</p>
                              <p className="text-[11px] text-muted-foreground">{account.email}</p>
                            </TableCell>
                            <TableCell className="text-right font-mono text-xs">
                              {formatNumber(account.sent)}
                            </TableCell>
                            <TableCell className="text-right font-mono text-xs text-destructive">
                              {formatNumber(account.failed)}
                            </TableCell>
                            <TableCell className="text-right font-mono text-xs">
                              {formatNumber(account.total)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border">
                  <CardTitle className="text-sm">Recent support tickets</CardTitle>
                  <Button asChild variant="ghost" size="sm" className="text-xs">
                    <Link to="/console/support">Open queue</Link>
                  </Button>
                </CardHeader>
                <CardContent className="divide-y divide-border p-0">
                  {overview.tickets.recent.length === 0 ? (
                    <p className="p-6 text-center text-xs text-muted-foreground">
                      No support tickets yet.
                    </p>
                  ) : (
                    overview.tickets.recent.map((ticket) => (
                      <Link
                        key={ticket._id}
                        to={`/console/support/${ticket._id}`}
                        className="flex items-start justify-between gap-3 p-3 transition-colors hover:bg-muted/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">{ticket.subject}</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {ticket.ticketNumber} · {ticket.email}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <StatusPill value={ticket.priority} />
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {formatRelative(ticket.createdAt)}
                          </span>
                        </div>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            </section>

            <section className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-xs lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <IconAlertTriangle className="size-4 text-muted-foreground" />
                    Recent errors and critical events
                  </CardTitle>
                  <Button asChild variant="ghost" size="sm" className="text-xs">
                    <Link to="/console/logs?level=error">View all</Link>
                  </Button>
                </CardHeader>
                <CardContent className="divide-y divide-border p-0">
                  {overview.logs.recentCritical.length === 0 ? (
                    <p className="p-6 text-center text-xs text-muted-foreground">
                      No errors or critical events recorded.
                    </p>
                  ) : (
                    overview.logs.recentCritical.map((log) => (
                      <div key={log._id} className="flex items-start gap-3 p-3">
                        <StatusPill value={log.level} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">{log.message}</p>
                          <p className="truncate font-mono text-[10px] text-muted-foreground">
                            {formatDate(log.timestamp)} · {log.category} · {log.path || log.service}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">Workspace inventory</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 pt-4">
                  {[
                    { label: "API keys", value: overview.counts.apiKeys, icon: IconKey },
                    { label: "Credentials", value: overview.counts.credentials, icon: IconShieldCheck },
                    { label: "Templates", value: overview.counts.templates, icon: IconTemplate },
                    { label: "Tickets", value: overview.counts.tickets, icon: IconMessages },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-border p-3">
                      <item.icon className="size-4 text-muted-foreground" />
                      <p className="mt-2 text-lg font-semibold">{formatNumber(item.value)}</p>
                      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </section>

            <section className="rounded-lg border border-border bg-muted/30 p-4">
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                <Badge variant="outline" className="font-mono text-[10px]">
                  snapshot {formatDate(overview.health.userServer.timestamp)}
                </Badge>
                <span>
                  Uptime samples:{" "}
                  {Object.entries(overview.health.uptime || {}).length === 0
                    ? "collecting"
                    : Object.entries(overview.health.uptime).map(([service, value]) => (
                        <span key={service} className="mr-2 font-mono">
                          {service}={value.percent ?? "—"}%
                        </span>
                      ))}
                </span>
              </div>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
