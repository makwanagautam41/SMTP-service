import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  IconActivity,
  IconCheck,
  IconClock,
  IconKey,
  IconLoader2,
  IconLock,
  IconMail,
  IconRefresh,
  IconSearch,
  IconSend,
  IconTemplate,
  IconX,
} from "@tabler/icons-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PageHeader from "@/components/site/page-header";
import DashboardCustomizer from "@/components/dashboard/DashboardCustomizer";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { useDashboardQuery } from "@/hooks/useDashboardQueries";
import { useDashboardPrefsStore } from "@/stores/useDashboardPrefsStore";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

function DashboardSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6"
      aria-label="Loading dashboard"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="p-4 space-y-3">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-24" />
          </Card>
        ))}
      </div>
      <div className="grid lg:grid-cols-5 gap-6">
        <Skeleton className="h-72 lg:col-span-3 rounded-xl" />
        <Skeleton className="h-72 lg:col-span-2 rounded-xl" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

function StatusBadge({ status }) {
  if (status === "sent") {
    return (
      <Badge variant="outline" className="gap-1 font-mono text-[11px]">
        <IconCheck className="size-3" />
        Sent
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge variant="destructive" className="gap-1 font-mono text-[11px]">
        <IconX className="size-3" />
        Failed
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="gap-1 font-mono text-[11px]">
      <IconClock className="size-3" />
      {status === "sending" ? "Sending" : "Pending"}
    </Badge>
  );
}

const VALID_RANGES = new Set(["7d", "30d", "90d"]);
const VALID_STATUSES = new Set(["all", "sent", "failed", "pending"]);

export default function Dashboard() {
  const { getParam, setParams } = useRouteQuery();

  const rawRange = getParam("range", "30d");
  const range = VALID_RANGES.has(rawRange) ? rawRange : "30d";

  const rawStatus = getParam("status", "all");
  const statusFilter = VALID_STATUSES.has(rawStatus) ? rawStatus : "all";

  const apiKeyFilter = getParam("apiKey", "all") || "all";
  const page = Math.max(parseInt(getParam("page", "1"), 10) || 1, 1);
  const urlSearch = getParam("search", "");
  const selectedEmailId = getParam("emailId", "");

  const [searchInput, setSearchInput] = useState(urlSearch);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;
    const timer = setTimeout(() => {
      setParams({ search: trimmed || null, page: null }, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, setParams]);

  const layout = useDashboardPrefsStore((s) => s.layout);
  const widgets = useDashboardPrefsStore((s) => s.widgets);

  const { data, isLoading, isError, error, refetch, isFetching } = useDashboardQuery({
    page,
    limit: 10,
    status: statusFilter,
    range,
    search: urlSearch,
    apiKeyId: apiKeyFilter,
  });

  if (isLoading && !data) {
    return (
      <main className="min-h-screen bg-background">
        <PageHeader
          eyebrow="Command Center"
          title="Delivery Dashboard"
          description="Monitor queue health, credential throughput, API key usage, and real-time delivery outcomes."
        />
        <DashboardSkeleton />
      </main>
    );
  }

  if (isError && !data) {
    return (
      <main className="min-h-screen bg-background px-4 py-12">
        <div className="mx-auto max-w-md">
          <ErrorState
            title="Dashboard unavailable"
            description={error?.message || "We could not load your delivery metrics."}
            onRetry={refetch}
            retrying={isFetching}
          />
        </div>
      </main>
    );
  }

  const {
    summary = {},
    timeSeries = [],
    availableApiKeys = [],
    apiKeyUsage = [],
    credentialUsage = [],
    templateUsage = [],
    recentActivity = [],
    recentEmails = [],
    pagination = { page: 1, totalPages: 1, totalFiltered: 0 },
  } = data || {};

  const filterKeysList = availableApiKeys.length > 0 ? availableApiKeys : apiKeyUsage;
  const activeKeyObj =
    apiKeyFilter !== "all"
      ? filterKeysList.find((k) => String(k._id) === String(apiKeyFilter))
      : null;

  const selectedEmail = selectedEmailId
    ? [...recentEmails, ...recentActivity].find(
        (item) => String(item._id) === String(selectedEmailId)
      ) || null
    : null;

  const openEmailDetail = (item) => {
    if (item?._id) {
      setParams({ emailId: item._id });
    }
  };

  const pieData = [
    { name: "Sent", value: summary.sentEmails || 0, color: "var(--foreground)" },
    { name: "Failed", value: summary.failedEmails || 0, color: "var(--destructive)" },
    { name: "Queued", value: summary.pendingEmails || 0, color: "var(--muted-foreground)" },
  ];

  const isCompact = layout === "compact";

  const renderWidget = (widgetId) => {
    switch (widgetId) {
      case "kpis":
        return (
          <section
            key="kpis"
            aria-label="Key metrics"
            className={`grid gap-3 sm:gap-4 ${
              isCompact ? "grid-cols-2 md:grid-cols-4" : "grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {[
              {
                label: "Total Dispatched",
                value: (summary.totalEmails || 0).toLocaleString(),
                sub: `Avg ${summary.avgAttempts ?? 0} attempts`,
                icon: IconSend,
              },
              {
                label: "Success Rate",
                value: `${summary.successRate ?? 0}%`,
                sub: `${(summary.sentEmails || 0).toLocaleString()} delivered`,
                icon: IconCheck,
              },
              {
                label: "Failed / Attention",
                value: (summary.failedEmails || 0).toLocaleString(),
                sub: `${summary.failureRate ?? 0}% failure rate`,
                icon: IconX,
              },
              {
                label: "Active Workspace",
                value: `${summary.activeApiKeys || 0}/${summary.totalApiKeys || 0}`,
                sub: `${summary.totalCredentials || 0} credentials · ${summary.totalTemplates || 0} templates`,
                icon: IconKey,
              },
            ].map(({ label, value, sub, icon: Icon }) => (
              <Card key={label} className="shadow-xs">
                <CardContent className="pt-5 space-y-2">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="font-mono text-[10px] uppercase tracking-wider truncate">
                      {label}
                    </span>
                    <Icon className="size-4 shrink-0" />
                  </div>
                  <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                    {value}
                  </p>
                  <p className="text-[11px] font-mono text-muted-foreground truncate">{sub}</p>
                </CardContent>
              </Card>
            ))}
          </section>
        );

      case "volumeChart":
        return (
          <Card key="volumeChart" className="min-w-0 shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <CardTitle className="text-base font-semibold">Usage Over Time</CardTitle>
                  <CardDescription>Daily sent vs failed messages ({range})</CardDescription>
                </div>
                <Badge variant="outline" className="font-mono text-[10px] uppercase">
                  {range}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-60 w-full min-w-0">
                <ResponsiveContainer width="100%" height={240} minWidth={0}>
                  <BarChart data={timeSeries}>
                    <XAxis
                      dataKey="label"
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={20}
                    />
                    <YAxis
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="sent" name="Sent" stackId="a" fill="var(--foreground)" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="failed" name="Failed" stackId="a" fill="var(--destructive)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        );

      case "statusBreakdown":
        return (
          <Card key="statusBreakdown" className="min-w-0 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Status Ratio</CardTitle>
              <CardDescription>Overall delivery outcome distribution</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="h-48 w-full min-w-0 flex items-center justify-center">
                <ResponsiveContainer width="100%" height={192} minWidth={0}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={68}
                      stroke="var(--card)"
                      strokeWidth={2}
                    >
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center border-t border-border pt-3">
                <div>
                  <p className="font-mono text-[10px] text-muted-foreground uppercase">Sent</p>
                  <p className="text-sm font-semibold tabular-nums">{summary.sentEmails || 0}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] text-muted-foreground uppercase">Queued</p>
                  <p className="text-sm font-semibold tabular-nums">{summary.pendingEmails || 0}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] text-muted-foreground uppercase">Failed</p>
                  <p className="text-sm font-semibold text-destructive tabular-nums">
                    {summary.failedEmails || 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        );

      case "apiKeyBreakdown":
        return (
          <Card key="apiKeyBreakdown" className="min-w-0 shadow-xs">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold">API Key Breakdown</CardTitle>
                <CardDescription>Send count and bound credential per key</CardDescription>
              </div>
              <Button asChild variant="ghost" size="xs">
                <Link to="/apikeys">Manage</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {apiKeyUsage.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  No API keys created yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {apiKeyUsage.map((keyItem) => {
                    const isKeySelected = String(apiKeyFilter) === String(keyItem._id);
                    return (
                      <button
                        key={keyItem._id}
                        type="button"
                        onClick={() =>
                          setParams({
                            apiKey: isKeySelected ? null : keyItem._id,
                            page: null,
                          })
                        }
                        className={[
                          "w-full text-left rounded-lg border p-3 flex items-center justify-between gap-3 transition-colors cursor-pointer",
                          isKeySelected
                            ? "border-foreground bg-muted"
                            : "border-border bg-muted/30 hover:bg-muted/60",
                        ].join(" ")}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <IconKey className="size-3.5 text-muted-foreground shrink-0" />
                            <span className="text-xs font-semibold text-foreground truncate">
                              {keyItem.name || "Untitled key"}
                            </span>
                            <Badge
                              variant={keyItem.active ? "outline" : "secondary"}
                              className="text-[10px] font-mono"
                            >
                              {keyItem.active ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                          <p className="text-[11px] font-mono text-muted-foreground truncate mt-1">
                            {keyItem.appCredential?.appUserEmail || "Default sender"}
                          </p>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <p className="text-sm font-semibold tabular-nums">
                            {keyItem.usageCount || 0}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {keyItem.sentCount || 0} sent · {keyItem.failedCount || 0} fail
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        );

      case "credentialBreakdown":
        return (
          <Card key="credentialBreakdown" className="min-w-0 shadow-xs">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold">Credential Breakdown</CardTitle>
                <CardDescription>Volume routed through each SMTP identity</CardDescription>
              </div>
              <Button asChild variant="ghost" size="xs">
                <Link to="/app-credentials">Manage</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {credentialUsage.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  No App Credentials configured yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {credentialUsage.map((cred) => (
                    <div
                      key={cred._id}
                      className="rounded-lg border border-border bg-muted/30 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <IconLock className="size-3.5 text-muted-foreground shrink-0" />
                          <span className="text-xs font-semibold text-foreground truncate">
                            {cred.appName}
                          </span>
                          <Badge variant="outline" className="text-[10px] font-mono">
                            {cred.keyCount} key{cred.keyCount === 1 ? "" : "s"}
                          </Badge>
                        </div>
                        <p className="text-[11px] font-mono text-muted-foreground truncate mt-1">
                          {cred.appUserEmail}
                        </p>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <p className="text-sm font-semibold tabular-nums">{cred.total || 0}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {cred.sent || 0} sent · {cred.failed || 0} fail
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );

      case "templateBreakdown":
        return (
          <Card key="templateBreakdown" className="min-w-0 shadow-xs">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold">Template Usage</CardTitle>
                <CardDescription>Top templates invoked via templateId</CardDescription>
              </div>
              <Button asChild variant="ghost" size="xs">
                <Link to="/email-template">Library</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {templateUsage.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  No template-based sends recorded yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {templateUsage.map((tpl) => (
                    <div
                      key={tpl.templateId}
                      className="rounded-lg border border-border bg-muted/30 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <IconTemplate className="size-3.5 text-muted-foreground shrink-0" />
                          <span className="text-xs font-semibold text-foreground truncate">
                            {tpl.subject}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-muted-foreground truncate mt-1">
                          {tpl.templateId}
                        </p>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <p className="text-sm font-semibold tabular-nums">{tpl.total}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {tpl.sent} sent · {tpl.failed} fail
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );

      case "recentActivity":
        return (
          <Card key="recentActivity" className="min-w-0 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <IconActivity className="size-4 text-muted-foreground" />
                Recent Activity
              </CardTitle>
              <CardDescription>Latest delivery events across your queue</CardDescription>
            </CardHeader>
            <CardContent>
              {recentActivity.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  No delivery activity yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {recentActivity.map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => openEmailDetail(item)}
                      className="w-full text-left rounded-lg border border-border bg-muted/20 hover:bg-muted/50 p-3 transition-colors cursor-pointer flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {item.subject || "(No subject)"}
                        </p>
                        <p className="text-[11px] font-mono text-muted-foreground truncate">
                          To: {item.to}
                        </p>
                        {item.lastError && (
                          <p className="text-[11px] text-destructive line-clamp-1">
                            {item.lastError}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <StatusBadge status={item.status} />
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {new Date(item.updatedAt || item.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );

      case "deliveryLogs":
        return (
          <Card key="deliveryLogs" className="min-w-0 shadow-xs overflow-hidden">
            <CardHeader className="border-b border-border space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-semibold">Message Logs</CardTitle>
                  <CardDescription>
                    Click any delivery record to inspect headers and event history
                  </CardDescription>
                </div>

                <div className="relative w-full sm:w-64">
                  <IconSearch className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    type="search"
                    placeholder="Filter recipient, sender, subject..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="pl-9 h-8 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {["all", "sent", "failed", "pending"].map((status) => (
                  <Button
                    key={status}
                    variant={statusFilter === status ? "default" : "outline"}
                    size="xs"
                    onClick={() => {
                      setParams({ status: status === "all" ? null : status, page: null });
                    }}
                    className="capitalize"
                  >
                    {status}
                  </Button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {recentEmails.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={IconMail}
                    title="No messages match your filter"
                    description="Try clearing the search query or switching status filter."
                  />
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Subject</TableHead>
                          <TableHead>From</TableHead>
                          <TableHead>Recipient</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Queued At</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {recentEmails.map((email) => (
                          <TableRow
                            key={email._id}
                            onClick={() => openEmailDetail(email)}
                            className="cursor-pointer"
                          >
                            <TableCell className="font-medium max-w-[220px] truncate">
                              {email.subject || "(No subject)"}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground max-w-[180px] truncate">
                              {email.from}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground max-w-[180px] truncate">
                              {email.to}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={email.status} />
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {new Date(email.createdAt).toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Card List (no horizontal table squish) */}
                  <div className="md:hidden divide-y divide-border">
                    {recentEmails.map((email) => (
                      <button
                        key={email._id}
                        type="button"
                        onClick={() => openEmailDetail(email)}
                        className="w-full text-left p-4 space-y-2 hover:bg-muted/40 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground line-clamp-1">
                            {email.subject || "(No subject)"}
                          </p>
                          <StatusBadge status={email.status} />
                        </div>
                        <p className="text-xs font-mono text-muted-foreground truncate">
                          To: {email.to}
                        </p>
                        <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                          <span className="truncate max-w-[180px]">From: {email.from}</span>
                          <span>{new Date(email.createdAt).toLocaleDateString()}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {pagination.totalPages > 1 && (
                <div className="p-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-mono">
                    Page {pagination.page} of {pagination.totalPages} ({pagination.totalFiltered}{" "}
                    messages)
                  </span>
                  <Pagination className="w-auto mx-0">
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            if (page > 1) {
                              const nextPage = page - 1;
                              setParams({ page: nextPage <= 1 ? null : nextPage });
                            }
                          }}
                          className={page <= 1 ? "pointer-events-none opacity-50" : ""}
                        />
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationNext
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            if (page < pagination.totalPages) {
                              setParams({ page: page + 1 });
                            }
                          }}
                          className={
                            page >= pagination.totalPages ? "pointer-events-none opacity-50" : ""
                          }
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </CardContent>
          </Card>
        );

      default:
        return null;
    }
  };

  // Group enabled widgets dynamically into clean responsive rows honoring user order
  const enabledWidgets = widgets.filter((w) => w.enabled);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHeader
        eyebrow="Command Center"
        title="Delivery Dashboard"
        description="Monitor queue throughput, delivery rates, API key activity, and per-credential performance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={apiKeyFilter}
              onValueChange={(value) =>
                setParams({ apiKey: value === "all" ? null : value, page: null })
              }
            >
              <SelectTrigger
                size="sm"
                className="w-full sm:w-[210px] font-mono text-xs"
                aria-label="Filter dashboard records by API key"
              >
                <IconKey className="size-3.5 text-muted-foreground shrink-0" />
                <SelectValue placeholder="All API Keys" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All API Keys</SelectItem>
                {filterKeysList.map((keyItem) => (
                  <SelectItem key={keyItem._id} value={String(keyItem._id)}>
                    {keyItem.name || "Untitled key"}
                    {!keyItem.active ? " (Inactive)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Tabs
              value={range}
              onValueChange={(val) =>
                setParams({ range: val === "30d" ? null : val, page: null })
              }
            >
              <TabsList>
                <TabsTrigger value="7d" className="font-mono text-xs">
                  7d
                </TabsTrigger>
                <TabsTrigger value="30d" className="font-mono text-xs">
                  30d
                </TabsTrigger>
                <TabsTrigger value="90d" className="font-mono text-xs">
                  90d
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="gap-1.5"
            >
              {isFetching ? (
                <IconLoader2 className="size-4 animate-spin" />
              ) : (
                <IconRefresh className="size-4" />
              )}
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            <DashboardCustomizer />
          </div>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {activeKeyObj && (
          <div className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <IconKey className="size-4 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">Filtered by API key:</span>
              <span className="font-semibold text-foreground truncate">
                {activeKeyObj.name || "Untitled key"}
              </span>
              {activeKeyObj.appCredential?.appUserEmail && (
                <span className="font-mono text-muted-foreground hidden sm:inline truncate">
                  ({activeKeyObj.appCredential.appUserEmail})
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setParams({ apiKey: null, page: null })}
              className="gap-1 text-muted-foreground hover:text-foreground"
            >
              <IconX className="size-3.5" />
              Clear key filter
            </Button>
          </div>
        )}
        {enabledWidgets.length === 0 ? (
          <EmptyState
            icon={IconActivity}
            title="All widgets are hidden"
            description="Open Customize above to enable metrics, charts, breakdowns, or delivery logs."
          />
        ) : isCompact ? (
          <div className="space-y-4">
            {enabledWidgets.map((w) => renderWidget(w.id))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {enabledWidgets.map((w) => {
              const isFullSpan =
                w.id === "kpis" || w.id === "deliveryLogs" || w.id === "volumeChart";
              return (
                <div
                  key={w.id}
                  className={isFullSpan ? "lg:col-span-2 min-w-0" : "min-w-0"}
                >
                  {renderWidget(w.id)}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Email Detail Dialog */}
      <Dialog
        open={Boolean(selectedEmail)}
        onOpenChange={(open) => !open && setParams({ emailId: null }, { replace: true })}
      >
        <DialogContent className="sm:max-w-xl max-h-[88vh] overflow-y-auto">
          {selectedEmail && (
            <>
              <DialogHeader>
                <DialogTitle className="pr-6">
                  {selectedEmail.subject || "(No subject)"}
                </DialogTitle>
                <DialogDescription className="font-mono text-xs break-all">
                  Message ID: {selectedEmail._id}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  ["From", selectedEmail.from || "SMTPLite"],
                  ["To", selectedEmail.to],
                  ["Status", selectedEmail.status],
                  ["Attempts", String(selectedEmail.attempts || 0)],
                  [
                    "Queued",
                    selectedEmail.createdAt
                      ? new Date(selectedEmail.createdAt).toLocaleString()
                      : "—",
                  ],
                  [
                    "Updated",
                    selectedEmail.updatedAt
                      ? new Date(selectedEmail.updatedAt).toLocaleString()
                      : "—",
                  ],
                ].map(([label, val]) => (
                  <div key={label} className="p-3 rounded-lg border border-border bg-muted/40">
                    <p className="font-mono text-[10px] text-muted-foreground uppercase">
                      {label}
                    </p>
                    <p className="font-medium text-foreground mt-1 break-words">{val}</p>
                  </div>
                ))}
              </div>

              {selectedEmail.lastError && (
                <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-xs text-destructive">
                  <strong>Latest error:</strong> {selectedEmail.lastError}
                </div>
              )}

              {Array.isArray(selectedEmail.events) && selectedEmail.events.length > 0 && (
                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Delivery Timeline
                  </p>
                  <div className="space-y-1.5">
                    {selectedEmail.events.map((evt, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs font-mono"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge variant="outline" className="text-[10px] uppercase">
                            {evt.status}
                          </Badge>
                          {evt.error && (
                            <span className="text-destructive truncate">{evt.error}</span>
                          )}
                        </div>
                        <span className="text-muted-foreground shrink-0">
                          {evt.at ? new Date(evt.at).toLocaleTimeString() : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
