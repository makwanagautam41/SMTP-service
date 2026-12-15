import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  IconArchive,
  IconBug,
  IconFilter,
  IconLoader2,
  IconRefresh,
  IconSearch,
  IconTerminal2,
} from "@tabler/icons-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useConsoleLogsQuery,
  useConsoleResolveLogMutation,
} from "@/hooks/useConsoleQueries";
import { formatDate, formatNumber } from "@/components/console/format";

const LEVELS = ["all", "critical", "error", "warn", "info", "debug"];
const PAGE_SIZE = 30;

export default function ConsoleLogs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [page, setPage] = useState(1);
  const [includeArchive, setIncludeArchive] = useState(false);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);

  const level = searchParams.get("level") || "all";
  const category = searchParams.get("category") || "all";
  const service = searchParams.get("service") || "all";
  const requestId = searchParams.get("requestId") || "";
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";

  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === "all") next.delete(key);
    else next.set(key, value);
    setPage(1);
    setSearchParams(next, { replace: true });
  };

  const params = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      level,
      category,
      service,
      requestId,
      search: appliedSearch,
      from,
      to,
      ...(includeArchive && { includeArchive: "true" }),
    }),
    [page, level, category, service, requestId, appliedSearch, from, to, includeArchive],
  );

  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleLogsQuery(params);
  const resolveLog = useConsoleResolveLogMutation();

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  };

  return (
    <>
      <PageHeader
        eyebrow="Observability"
        title="System logs"
        description="Filterable request, error, security, deliverability, support, and health events with millisecond timestamps."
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

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-4">
        <Card className="shadow-xs">
          <CardContent className="space-y-3 p-4">
            <form onSubmit={submitSearch} className="flex gap-2">
              <div className="relative flex-1">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search message, path, email, IP"
                  className="pl-9"
                  aria-label="Search logs"
                />
              </div>
              <Button type="submit" variant="outline">
                Search
              </Button>
            </form>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <Button
                type="button"
                size="sm"
                variant={includeArchive ? "default" : "outline"}
                className="gap-1.5 sm:col-span-2 lg:col-span-1"
                onClick={() => {
                  if (includeArchive) {
                    setIncludeArchive(false);
                    setPage(1);
                  } else {
                    setConfirmArchiveOpen(true);
                  }
                }}
              >
                <IconArchive className="size-4" />
                {includeArchive ? "Archives included" : "Search archives"}
              </Button>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Level
                </Label>
                <Select value={level} onValueChange={(value) => setFilter("level", value)}>
                  <SelectTrigger aria-label="Log level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEVELS.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Category
                </Label>
                <Select value={category} onValueChange={(value) => setFilter("category", value)}>
                  <SelectTrigger aria-label="Log category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">all</SelectItem>
                    {(data?.filters?.categories || []).map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Service
                </Label>
                <Select value={service} onValueChange={(value) => setFilter("service", value)}>
                  <SelectTrigger aria-label="Log service">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">all</SelectItem>
                    <SelectItem value="smtp-user-server">smtp-user-server</SelectItem>
                    <SelectItem value="smtp-service-server">smtp-service-server</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  From
                </Label>
                <Input
                  type="date"
                  value={from}
                  onChange={(event) => setFilter("from", event.target.value)}
                  aria-label="From date"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  To
                </Label>
                <Input
                  type="date"
                  value={to}
                  onChange={(event) => setFilter("to", event.target.value)}
                  aria-label="To date"
                />
              </div>
            </div>

            {(requestId || appliedSearch) && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <IconFilter className="size-3.5" />
                {appliedSearch && <span>search: “{appliedSearch}”</span>}
                {requestId && <span>request: {requestId}</span>}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete("requestId");
                    setSearchParams(next, { replace: true });
                    setSearch("");
                    setAppliedSearch("");
                  }}
                >
                  Clear
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {includeArchive && isFetching && (
          <div className="flex items-center gap-2 rounded-md border border-border p-3 text-sm text-muted-foreground" role="status" aria-live="polite">
            <IconLoader2 className="size-4 animate-spin" />
            Request sent to the SMTP VPS; archived log records are arriving…
          </div>
        )}

        {isError ? (
          <ErrorState
            description={error?.message || "Unable to load logs."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading ? (
          <ListSkeleton rows={8} />
        ) : data?.items?.length === 0 ? (
          <EmptyState
            icon={IconTerminal2}
            title="No log entries match"
            description="Widen the date range or remove filters."
          />
        ) : (
          <>
            <div className="rounded-lg border border-border bg-card shadow-xs overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-44">Timestamp</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead className="hidden lg:table-cell">Category</TableHead>
                    <TableHead className="hidden lg:table-cell">Request</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((log) => (
                    <TableRow key={`${log._archived ? "archive" : "primary"}-${log._archive?.connectionId || ""}-${log._id}`}>
                      <TableCell className="font-mono text-[10px] text-muted-foreground">
                        {formatDate(log.timestamp)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          <StatusPill value={log.level} />
                          {log.resolvedAt && <Badge variant="outline">Resolved</Badge>}
                          {log._archived && <Badge variant="outline">Archive</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[420px]">
                        <p className="truncate text-xs">{log.message}</p>
                        <p className="truncate font-mono text-[10px] text-muted-foreground">
                          {log.service} · {log.method} {log.path}{" "}
                          {log.statusCode ? `→ ${log.statusCode}` : ""}{" "}
                          {log.durationMs !== null ? `${log.durationMs}ms` : ""}
                        </p>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {log.category}
                        </span>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {log.requestId ? log.requestId.slice(0, 12) : "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => {
                            setResolutionNote("");
                            setSelected(log);
                          }}
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-muted-foreground">
                {formatNumber(data.total)} entries · page {data.page} of {data.pages || 1}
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

      <Sheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setResolutionNote("");
          }
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2">
                  <StatusPill value={selected.level} />
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {selected.category}
                  </span>
                </div>
                <SheetTitle className="text-base">{selected.message}</SheetTitle>
                <SheetDescription className="font-mono text-[11px]">
                  {formatDate(selected.timestamp)}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4 px-4 pb-6">
                <dl className="grid grid-cols-2 gap-2 text-[11px]">
                  {[
                    ["Service", selected.service],
                    ["Method", selected.method || "—"],
                    ["Path", selected.path || "—"],
                    ["Status", selected.statusCode ?? "—"],
                    ["Duration", selected.durationMs !== null ? `${selected.durationMs} ms` : "—"],
                    ["IP", selected.ip || "—"],
                    ["User", selected.userEmail || selected.userId || "—"],
                    ["Request ID", selected.requestId || "—"],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-md border border-border p-2">
                      <dt className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        {label}
                      </dt>
                      <dd className="mt-1 break-all font-mono text-[11px]">{value}</dd>
                    </div>
                  ))}
                </dl>

                <div>
                  <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    <IconBug className="size-3.5" />
                    Metadata
                  </p>
                  <pre className="max-h-72 overflow-auto rounded-md border border-border bg-muted/40 p-3 font-mono text-[11px] whitespace-pre-wrap">
                    {JSON.stringify(selected.meta || {}, null, 2)}
                  </pre>
                </div>

                {selected.stack && (
                  <div>
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      Stack trace
                    </p>
                    <pre className="max-h-72 overflow-auto rounded-md border border-destructive/30 bg-destructive/5 p-3 font-mono text-[10px] whitespace-pre-wrap text-destructive">
                      {selected.stack}
                    </pre>
                  </div>
                )}

                {selected.userAgent && (
                  <div>
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      User agent
                    </p>
                    <p className="break-all rounded-md border border-border p-2 font-mono text-[10px] text-muted-foreground">
                      {selected.userAgent}
                    </p>
                  </div>
                )}

                {["error", "critical"].includes(selected.level) && (
                  <section className="space-y-2 rounded-md border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-medium">Resolution</h3>
                      {selected.resolvedAt && <Badge variant="outline">Resolved</Badge>}
                    </div>
                    {selected.resolvedAt ? (
                      <>
                        <p className="text-xs text-muted-foreground">
                          Marked resolved {formatDate(selected.resolvedAt)}
                          {selected.resolvedByEmail ? ` by ${selected.resolvedByEmail}` : ""}
                        </p>
                        {selected.resolutionNote && (
                          <p className="whitespace-pre-wrap text-xs leading-relaxed">
                            {selected.resolutionNote}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <Label htmlFor="log-resolution-note">Resolution note (optional)</Label>
                        <Textarea
                          id="log-resolution-note"
                          value={resolutionNote}
                          onChange={(event) => setResolutionNote(event.target.value)}
                          rows={3}
                          maxLength={2000}
                          placeholder="Describe what fixed or mitigated this error."
                        />
                        <Button
                          size="sm"
                          className="w-full"
                          disabled={resolveLog.isPending}
                          onClick={() =>
                            resolveLog.mutate(
                              {
                                id: selected._id,
                                resolutionNote: resolutionNote.trim(),
                              },
                              {
                                onSuccess: (result) => {
                                  setSelected(result.log);
                                  setResolutionNote("");
                                },
                              },
                            )
                          }
                        >
                          {resolveLog.isPending ? "Saving…" : "Mark as resolved"}
                        </Button>
                      </>
                    )}
                  </section>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmArchiveOpen} onOpenChange={setConfirmArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Search archived logs?</AlertDialogTitle>
            <AlertDialogDescription>
              Matching log records will be fetched from configured archive databases on the SMTP
              VPS and merged into this view. This is a read-only request; active and unresolved
              errors remain in the primary database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setIncludeArchive(true);
                setPage(1);
                setConfirmArchiveOpen(false);
              }}
            >
              Fetch archived logs
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
