import React from "react";
import {
  IconActivity,
  IconCpu,
  IconDatabase,
  IconRefresh,
  IconServer,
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
import StatusPill from "@/components/console/status-pill";
import StatCard from "@/components/console/stat-card";
import { ErrorState } from "@/components/shared/StateViews";
import { useConsoleHealthQuery } from "@/hooks/useConsoleQueries";
import {
  formatBytes,
  formatDate,
  formatDuration,
  formatNumber,
} from "@/components/console/format";

function Row({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border py-1.5 last:border-0">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="max-w-[60%] break-all text-right font-mono text-[11px]">{value}</span>
    </div>
  );
}

function redisState(status) {
  if (status?.ready) return "Connected";
  if (status?.configured) return "Fallback active";
  return "Memory only";
}

function RedisHealthRows({ status, ping }) {
  return (
    <>
      <Row
        label="State"
        value={
          <StatusPill
            value={status?.ready ? "ok" : status?.configured ? "warning" : "pending"}
          />
        }
      />
      <Row label="Connection" value={redisState(status)} />
      <Row label="Backend" value={status?.backend || ping?.backend || "—"} />
      <Row label="Active connection" value={status?.activeConnection || "—"} />
      <Row label="Configured connections" value={status?.connectionCount ?? "—"} />
      <Row label="Configuration source" value={status?.source || "—"} />
      <Row
        label="Ping"
        value={<StatusPill value={ping?.ok ? "ok" : "failed"} />}
      />
      <Row label="Ping latency" value={`${ping?.latencyMs ?? "—"} ms`} />
      {(status?.lastError || ping?.error) && (
        <Row label="Last error" value={status.lastError || ping.error} />
      )}
    </>
  );
}

export default function ConsoleHealth() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleHealthQuery();
  const health = data?.health;
  const emailHealth = health?.emailService || {};
  const userRedisStatus = health?.userServer?.redis;
  const emailState = !emailHealth.configured
    ? "Not configured"
    : !emailHealth.reachable
      ? "Unreachable"
      : emailHealth.status >= 500
        ? "Degraded"
        : !emailHealth.detailsAvailable
          ? "Details off"
          : emailHealth.ok
            ? "Online"
            : "Degraded";
  const emailHint = !emailHealth.configured
    ? "not configured"
    : emailHealth.detailsAvailable
      ? `${emailHealth.latencyMs ?? "—"} ms health latency`
      : emailHealth.error || `${emailHealth.latencyMs ?? "—"} ms health latency`;

  return (
    <>
      <PageHeader
        eyebrow="Infrastructure"
        title="Service health"
        description="In-depth live status for the user API, email API, MongoDB, Redis, and the SMTP delivery queue."
        actions={
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <IconRefresh className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
            Run check
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {isError ? (
          <ErrorState
            description={error?.message || "Unable to load health data."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading || !health ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        ) : (
          <div className="space-y-6">
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                label="User API"
                value={health.userServer.ok ? "Online" : "Degraded"}
                hint={`${formatDuration(health.userServer.uptimeSeconds)} uptime`}
                icon={IconServer}
                tone={health.userServer.ok ? "text-emerald-600" : "text-destructive"}
              />
              <StatCard
                label="MongoDB"
                value={health.userServer.database}
                hint={
                  health.userServer.databaseError ||
                  `${health.userServer.databaseLatencyMs ?? "—"} ms ping`
                }
                icon={IconDatabase}
              />
              <StatCard
                label="Redis"
                value={redisState(userRedisStatus)}
                hint={`${health.userServer.redis?.ping?.latencyMs ?? "—"} ms ping · ${
                  userRedisStatus?.activeConnection || "rate limit backend"
                }`}
                icon={IconWaveSine}
              />
              <StatCard
                label="Email API"
                value={emailState}
                hint={emailHint}
                icon={IconActivity}
                tone={
                  emailHealth.ok
                    ? "text-emerald-600"
                    : emailHealth.reachable && emailHealth.status < 500
                      ? "text-muted-foreground"
                      : "text-destructive"
                }
              />
            </section>

            <section className="grid gap-4 lg:grid-cols-2">
              <Card className="shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border">
                  <CardTitle className="text-sm">User API runtime</CardTitle>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {health.userServer.process?.platform} · node{" "}
                    {health.userServer.process?.nodeVersion}
                  </Badge>
                </CardHeader>
                <CardContent className="pt-2">
                  <Row label="Process ID" value={health.userServer.process?.pid} />
                  <Row
                    label="RSS memory"
                    value={formatBytes(health.userServer.process?.rss)}
                  />
                  <Row
                    label="Heap used / total"
                    value={`${formatBytes(health.userServer.process?.heapUsed)} / ${formatBytes(
                      health.userServer.process?.heapTotal,
                    )}`}
                  />
                  <Row
                    label="System memory"
                    value={`${formatBytes(
                      (health.userServer.process?.totalMemory || 0) -
                        (health.userServer.process?.freeMemory || 0),
                    )} used / ${formatBytes(health.userServer.process?.totalMemory)}`}
                  />
                  <Row label="CPU cores" value={health.userServer.process?.cpuCount} />
                  <Row
                    label="Load average"
                    value={(health.userServer.process?.loadAverage || [])
                      .map((value) => value.toFixed(2))
                      .join(" · ")}
                  />
                  <Row label="Snapshot" value={formatDate(health.userServer.timestamp)} />
                </CardContent>
              </Card>

              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">Email service probe</CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  <Row
                    label="Status"
                    value={
                      <StatusPill
                        value={
                          emailHealth.ok
                            ? "ok"
                            : emailHealth.reachable && emailHealth.status < 500
                              ? "warning"
                              : "failed"
                        }
                      />
                    }
                  />
                  <Row label="HTTP status" value={emailHealth.status || "—"} />
                  <Row label="Latency" value={`${emailHealth.latencyMs ?? "—"} ms`} />
                  <Row
                    label="Configured"
                    value={emailHealth.configured === false ? "no" : "yes"}
                  />
                  {emailHealth.error && (
                    <Row label="Details" value={emailHealth.error} />
                  )}
                  {emailHealth.data?.process && (
                    <>
                      <Row label="Version" value={emailHealth.data.version || "—"} />
                      <Row label="Environment" value={emailHealth.data.environment || "—"} />
                      <Row
                        label="Runtime"
                        value={`${emailHealth.data.process.platform || "—"} · ${
                          emailHealth.data.process.nodeVersion || "—"
                        }`}
                      />
                      <Row
                        label="Uptime"
                        value={formatDuration(emailHealth.data.uptimeSeconds)}
                      />
                      <Row label="Database" value={emailHealth.data.database || "—"} />
                      <Row
                        label="Database ping"
                        value={`${emailHealth.data.databaseLatencyMs ?? "—"} ms`}
                      />
                      <Row
                        label="Worker"
                        value={`${emailHealth.data.worker?.active ? "active" : "inactive"} · ${
                          emailHealth.data.worker?.id || "no worker ID"
                        }`}
                      />
                      <Row label="Process ID" value={emailHealth.data.process.pid} />
                      <Row
                        label="RSS memory"
                        value={formatBytes(emailHealth.data.process.rss)}
                      />
                      <Row
                        label="Heap used / total"
                        value={`${formatBytes(emailHealth.data.process.heapUsed)} / ${formatBytes(
                          emailHealth.data.process.heapTotal,
                        )}`}
                      />
                      <Row
                        label="System memory"
                        value={`${formatBytes(
                          (emailHealth.data.process.totalMemory || 0) -
                            (emailHealth.data.process.freeMemory || 0),
                        )} used / ${formatBytes(emailHealth.data.process.totalMemory)}`}
                      />
                      <Row label="CPU cores" value={emailHealth.data.process.cpuCount} />
                      <Row
                        label="Load average"
                        value={(emailHealth.data.process.loadAverage || [])
                          .map((value) => Number(value).toFixed(2))
                          .join(" · ") || "—"}
                      />
                      <Row label="Snapshot" value={formatDate(emailHealth.data.timestamp)} />
                    </>
                  )}
                  {emailHealth.data?.queue && (
                    <>
                      <Row label="Queue pending" value={emailHealth.data.queue.pending} />
                      <Row label="Queue sending" value={emailHealth.data.queue.sending} />
                      <Row label="Queue sent" value={emailHealth.data.queue.sent} />
                      <Row label="Queue failed" value={emailHealth.data.queue.failed} />
                    </>
                  )}
                  {emailHealth.data?.redisStatus && (
                    <div className="mt-3 border-t border-border pt-2">
                      <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                        Email server Redis
                      </p>
                      <RedisHealthRows
                        status={emailHealth.data.redisStatus}
                        ping={emailHealth.data.redis}
                      />
                    </div>
                  )}
                  <div className="mt-3">
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      Raw email API payload
                    </p>
                    <pre className="max-h-48 overflow-auto rounded-md border border-border bg-muted/40 p-2 font-mono text-[10px] whitespace-pre-wrap">
                      {JSON.stringify(health.emailService.data || {}, null, 2)}
                    </pre>
                  </div>
                </CardContent>
              </Card>
            </section>

            <section className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">SMTP queue</CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(health.userServer.queue || {}).map(([key, value]) => (
                      <div key={key} className="rounded-md border border-border p-2">
                        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                          {key}
                        </p>
                        <p className="mt-1 text-lg font-semibold">{formatNumber(value)}</p>
                      </div>
                    ))}
                  </div>
                  {health.userServer.queueError && (
                    <p className="mt-2 text-xs text-destructive">
                      Queue counts unavailable: {health.userServer.queueError}
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <IconCpu className="size-4 text-muted-foreground" />
                    Redis backend
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  <RedisHealthRows
                    status={health.userServer.redis}
                    ping={health.userServer.redis?.ping}
                  />
                </CardContent>
              </Card>

              <Card className="shadow-xs lg:col-span-1">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">24-hour uptime</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service</TableHead>
                        <TableHead className="text-right">Checks</TableHead>
                        <TableHead className="text-right">Uptime</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.keys(health.uptime || {}).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="py-6 text-center text-xs text-muted-foreground">
                            {health.uptimeError
                              ? `Unable to load health samples: ${health.uptimeError}`
                              : "Collecting health samples…"}
                          </TableCell>
                        </TableRow>
                      ) : (
                        Object.entries(health.uptime).map(([service, value]) => (
                          <TableRow key={service}>
                            <TableCell className="text-[11px]">{service}</TableCell>
                            <TableCell className="text-right font-mono text-[11px]">
                              {value.ok}/{value.total}
                            </TableCell>
                            <TableCell className="text-right font-mono text-[11px]">
                              {value.percent ?? "—"}%
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
