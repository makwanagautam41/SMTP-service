import React, { useMemo, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import {
  IconArchive,
  IconMail,
  IconLoader2,
  IconRefresh,
  IconRotate,
  IconSearch,
  IconTrash,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/site/page-header";
import StatusPill from "@/components/console/status-pill";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useConsoleDeleteEmailMutation,
  useConsoleEmailQuery,
  useConsoleEmailsQuery,
  useConsoleRetryEmailMutation,
} from "@/hooks/useConsoleQueries";
import { formatDate, formatNumber, formatRelative } from "@/components/console/format";

const ROLE_ORDER = { user: 0, employee: 1, admin: 2, administrative: 3 };

export default function ConsoleEmails() {
  const { role } = useOutletContext();
  const [searchParams] = useSearchParams();
  const userId = searchParams.get("userId") || "";
  const [scope, setScope] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [includeArchive, setIncludeArchive] = useState(false);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);

  const params = useMemo(
    () => ({
      page,
      limit: 25,
      scope,
      status,
      search: appliedSearch,
      userId,
      ...(includeArchive && { includeArchive: "true" }),
    }),
    [page, scope, status, appliedSearch, userId, includeArchive],
  );

  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleEmailsQuery(params);
  const detail = useConsoleEmailQuery(selectedId, includeArchive);
  const retry = useConsoleRetryEmailMutation();
  const remove = useConsoleDeleteEmailMutation();

  const canRetry = (ROLE_ORDER[role] ?? 0) >= ROLE_ORDER.admin;
  const canDelete = role === "administrative";
  const selected = detail.data?.email;

  return (
    <>
      <PageHeader
        eyebrow="Delivery"
        title="Email logs"
        description="Inspect every queued, sent, failed, or policy-suppressed message for users and the SMTPLite system mailbox."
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
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setAppliedSearch(search.trim());
              }}
            >
              <div className="relative flex-1">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search recipient, sender, or subject"
                  className="pl-9"
                  aria-label="Search emails"
                />
              </div>
              <Button type="submit" variant="outline">
                Search
              </Button>
            </form>

            <div className="flex flex-wrap items-end gap-3">
              <Button
                type="button"
                size="sm"
                variant={includeArchive ? "default" : "outline"}
                className="gap-1.5"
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
                  Scope
                </Label>
                <Select
                  value={scope}
                  onValueChange={(value) => {
                    setPage(1);
                    setScope(value);
                  }}
                >
                  <SelectTrigger className="w-48" aria-label="Email scope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All emails</SelectItem>
                    <SelectItem value="user">User emails</SelectItem>
                    <SelectItem value="system">System mailbox</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Status
                </Label>
                <Select
                  value={status}
                  onValueChange={(value) => {
                    setPage(1);
                    setStatus(value);
                  }}
                >
                  <SelectTrigger className="w-40" aria-label="Email status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="sending">Sending</SelectItem>
                    <SelectItem value="sent">Sent</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                    <SelectItem value="suppressed">Suppressed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {userId && (
                <Badge variant="outline" className="font-mono text-[10px]">
                  filtered by user {userId.slice(-8)}
                </Badge>
              )}
              <div className="ml-auto flex flex-wrap gap-1.5">
                {Object.entries(data?.statusCounts || {}).map(([key, value]) => (
                  <Badge key={key} variant="outline" className="gap-1 font-mono text-[10px]">
                    {key} {formatNumber(value)}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {includeArchive && isFetching && (
          <div className="flex items-center gap-2 rounded-md border border-border p-3 text-sm text-muted-foreground" role="status" aria-live="polite">
            <IconLoader2 className="size-4 animate-spin" />
            Request sent to the SMTP VPS; archived email records are arriving…
          </div>
        )}

        {isError ? (
          <ErrorState
            description={error?.message || "Unable to load email logs."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading ? (
          <ListSkeleton rows={8} />
        ) : data?.items?.length === 0 ? (
          <EmptyState
            icon={IconMail}
            title="No emails match"
            description="Try a different scope, status, or search term."
          />
        ) : (
          <>
            <div className="rounded-lg border border-border bg-card shadow-xs overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Sender</TableHead>
                    <TableHead className="hidden lg:table-cell">Account</TableHead>
                    <TableHead className="hidden md:table-cell">Created</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((email) => (
                    <TableRow key={`${email._archived ? "archive" : "primary"}-${email._archive?.connectionId || ""}-${email._id}`}>
                      <TableCell className="max-w-[200px] truncate font-mono text-[11px]">
                        {email.to}
                      </TableCell>
                      <TableCell className="max-w-[260px]">
                        <p className="truncate text-xs">{email.subject}</p>
                        {email._archived && (
                          <Badge variant="outline" className="mt-1 font-mono text-[9px] uppercase">
                            archive
                          </Badge>
                        )}
                        {email.isSystem && (
                          <Badge variant="outline" className="mt-1 font-mono text-[9px] uppercase">
                            system
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <StatusPill value={email.status} />
                          {email.attempts > 0 && (
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {email.attempts} attempt{email.attempts === 1 ? "" : "s"}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden max-w-[180px] truncate font-mono text-[10px] text-muted-foreground lg:table-cell">
                        {email.from}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {email.user?.email ? (
                          <div>
                            <p className="text-[11px]">{email.user.name}</p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {email.user.email}
                            </p>
                          </div>
                        ) : (
                          <span className="font-mono text-[10px] text-muted-foreground">system</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-[11px] text-muted-foreground md:table-cell">
                        {formatRelative(email.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => setSelectedId(email._id)}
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
                {formatNumber(data.total)} emails · page {data.page} of {data.pages || 1}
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

      <Sheet open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle className="text-base">Email detail</SheetTitle>
            <SheetDescription className="font-mono text-[11px]">
              {selectedId}
            </SheetDescription>
          </SheetHeader>

          {detail.isError ? (
            <div className="px-4">
              <ErrorState
                description={detail.error?.message || "Unable to load this email."}
                onRetry={() => detail.refetch()}
                retrying={detail.isFetching}
              />
            </div>
          ) : detail.isLoading || !selected ? (
            <div className="px-4">
              <ListSkeleton rows={3} />
            </div>
          ) : (
            <div className="space-y-4 px-4 pb-6">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill value={selected.status} />
                {selected._archived && <Badge variant="outline">Archived read-only</Badge>}
                {selected.isSystem && (
                  <Badge variant="outline" className="font-mono text-[10px] uppercase">
                    system mailbox
                  </Badge>
                )}
              </div>

              <dl className="space-y-2 text-[11px]">
                {[
                  ["To", selected.to],
                  ["From", selected.from],
                  ["Reply-To", selected.replyTo || selected.from],
                  ["Subject", selected.subject],
                  ["Type", selected.type || "system-other"],
                  ["Created", formatDate(selected.createdAt)],
                  ["Sent", selected.sentAt ? formatDate(selected.sentAt) : "—"],
                  ["Attempts", selected.attempts ?? 0],
                  ["Account", selected.user?.email || "system"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border border-border p-2">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      {label}
                    </p>
                    <p className="mt-1 break-words font-mono text-[11px]">{String(value ?? "—")}</p>
                  </div>
                ))}
              </dl>

              {selected.lastError && (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-destructive">
                    Last error
                  </p>
                  <p className="mt-1 break-words font-mono text-[11px] text-destructive">
                    {selected.lastError}
                  </p>
                </div>
              )}

              {(selected.events || []).length > 0 && (
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Event timeline
                  </p>
                  <div className="space-y-2">
                    {selected.events.map((event, index) => (
                      <div
                        key={`${event.status}-${index}`}
                        className="flex items-start justify-between gap-3 rounded-md border border-border p-2"
                      >
                        <div>
                          <StatusPill value={event.status} />
                          {event.error && (
                            <p className="mt-1 break-words font-mono text-[10px] text-destructive">
                              {event.error}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                          {formatDate(event.at)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(canRetry || canDelete) && !selected._archived && (
                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  {canRetry && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      disabled={retry.isPending || selected.status === "sending"}
                      onClick={() =>
                        retry.mutate(selectedId, {
                          onSuccess: () => {
                            detail.refetch();
                            setSelectedId(null);
                          },
                        })
                      }
                    >
                      <IconRotate className="size-3.5" />
                      Retry delivery
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="destructive"
                      size="sm"
                      className="gap-1.5"
                      disabled={remove.isPending}
                      onClick={() =>
                        remove.mutate(selectedId, {
                          onSuccess: () => setSelectedId(null),
                        })
                      }
                    >
                      <IconTrash className="size-3.5" />
                      Delete log
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmArchiveOpen} onOpenChange={setConfirmArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Search archived emails?</AlertDialogTitle>
            <AlertDialogDescription>
              This request will query the configured archive databases on the SMTP VPS and add
              matching archived records to these results. It does not restore or modify them.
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
              Fetch archived emails
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
