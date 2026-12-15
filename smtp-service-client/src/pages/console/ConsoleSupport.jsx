import React, { useState } from "react";
import { Link } from "react-router-dom";
import { IconMessages, IconRefresh, IconSearch } from "@tabler/icons-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { useConsoleTicketsQuery } from "@/hooks/useConsoleQueries";
import { formatNumber, formatRelative } from "@/components/console/format";

export default function ConsoleSupport() {
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleTicketsQuery({
      page,
      limit: 20,
      status,
      priority,
      search: appliedSearch,
    });

  return (
    <>
      <PageHeader
        eyebrow="Customer support"
        title="Support queue"
        description="Triage contact requests, urgent incidents, and user-visible issue threads."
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
                  placeholder="Search ticket number, name, email, subject"
                  className="pl-9"
                  aria-label="Search tickets"
                />
              </div>
              <Button type="submit" variant="outline">
                Search
              </Button>
            </form>
            <div className="flex flex-wrap gap-2">
              <Select
                value={status}
                onValueChange={(value) => {
                  setPage(1);
                  setStatus(value);
                }}
              >
                <SelectTrigger className="w-40" aria-label="Ticket status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In progress</SelectItem>
                  <SelectItem value="waiting">Waiting</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={priority}
                onValueChange={(value) => {
                  setPage(1);
                  setPriority(value);
                }}
              >
                <SelectTrigger className="w-40" aria-label="Ticket priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All priorities</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
              <div className="ml-auto flex flex-wrap gap-1.5">
                {Object.entries(data?.statusCounts || {}).map(([key, value]) => (
                  <Badge key={key} variant="outline" className="gap-1 font-mono text-[10px]">
                    {key.replaceAll("_", " ")} {formatNumber(value)}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {isError ? (
          <ErrorState
            description={error?.message || "Unable to load the support queue."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading ? (
          <ListSkeleton rows={6} />
        ) : data?.items?.length === 0 ? (
          <EmptyState
            icon={IconMessages}
            title="No tickets match"
            description="The queue is clear for this filter."
          />
        ) : (
          <>
            <div className="rounded-lg border border-border bg-card shadow-xs overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticket</TableHead>
                    <TableHead>Requester</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Category</TableHead>
                    <TableHead className="hidden md:table-cell">Opened</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((ticket) => (
                    <TableRow key={ticket._id}>
                      <TableCell>
                        <p className="max-w-[260px] truncate text-xs font-medium">
                          {ticket.subject}
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {ticket.ticketNumber}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="text-[11px]">{ticket.name}</p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {ticket.email}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusPill value={ticket.priority} />
                      </TableCell>
                      <TableCell>
                        <StatusPill value={ticket.status} />
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {ticket.category}
                        </span>
                      </TableCell>
                      <TableCell className="hidden text-[11px] text-muted-foreground md:table-cell">
                        {formatRelative(ticket.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-[11px]">
                          <Link to={`/console/support/${ticket._id}`}>Open</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-muted-foreground">
                {formatNumber(data.total)} tickets · page {data.page} of {data.pages || 1}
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
    </>
  );
}
