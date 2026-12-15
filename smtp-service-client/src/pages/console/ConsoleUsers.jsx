import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  IconExternalLink,
  IconSearch,
  IconShieldCheck,
  IconUsers,
} from "@tabler/icons-react";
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
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import PageHeader from "@/components/site/page-header";
import StatusPill from "@/components/console/status-pill";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import { useConsoleUsersQuery } from "@/hooks/useConsoleQueries";
import { formatNumber, formatRelative } from "@/components/console/format";

export default function ConsoleUsers() {
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [role, setRole] = useState("all");
  const [verified, setVerified] = useState("all");
  const [admin, setAdmin] = useState("all");
  const [page, setPage] = useState(1);

  const params = {
    page,
    limit: 20,
    search: appliedSearch,
    role,
    verified,
    admin,
  };
  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleUsersQuery(params);

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  };

  return (
    <>
      <PageHeader
        eyebrow="Directory"
        title="Users and access"
        description="Inspect every account, email volume, verification state, and administrative role."
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-4">
        <Card className="shadow-xs">
          <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
            <form onSubmit={submitSearch} className="flex flex-1 gap-2">
              <div className="relative flex-1">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by name or email"
                  className="pl-9"
                  aria-label="Search users"
                />
              </div>
              <Button type="submit" variant="outline">
                Search
              </Button>
            </form>
            <div className="grid grid-cols-3 gap-2">
              <Select
                value={role}
                onValueChange={(value) => {
                  setPage(1);
                  setRole(value);
                }}
              >
                <SelectTrigger className="w-full lg:w-36" aria-label="Filter role">
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All roles</SelectItem>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="employee">Employee</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="administrative">Administrative</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={verified}
                onValueChange={(value) => {
                  setPage(1);
                  setVerified(value);
                }}
              >
                <SelectTrigger className="w-full lg:w-36" aria-label="Filter verification">
                  <SelectValue placeholder="Verified" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any status</SelectItem>
                  <SelectItem value="true">Verified</SelectItem>
                  <SelectItem value="false">Unverified</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={admin}
                onValueChange={(value) => {
                  setPage(1);
                  setAdmin(value);
                }}
              >
                <SelectTrigger className="w-full lg:w-40" aria-label="Filter console access">
                  <SelectValue placeholder="Console" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any console</SelectItem>
                  <SelectItem value="true">Console access</SelectItem>
                  <SelectItem value="false">No console access</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {isError ? (
          <ErrorState
            description={error?.message || "Unable to load users."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading ? (
          <ListSkeleton rows={6} />
        ) : data?.items?.length === 0 ? (
          <EmptyState
            icon={IconUsers}
            title="No users match this view"
            description="Adjust the role, verification, or search filters."
          />
        ) : (
          <>
            <div className="rounded-lg border border-border bg-card shadow-xs">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Account</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Emails</TableHead>
                    <TableHead className="hidden lg:table-cell">Last login</TableHead>
                    <TableHead className="hidden lg:table-cell">Joined</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((user) => (
                    <TableRow key={user._id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="grid size-7 place-items-center rounded-md bg-muted font-mono text-[10px] uppercase">
                            {(user.name || user.email || "?").slice(0, 2)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium">{user.name}</p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          <StatusPill value={user.role || "user"} />
                          {user.adminAccess && (
                            <Badge variant="outline" className="gap-1 font-mono text-[10px]">
                              <IconShieldCheck className="size-3" />
                              console
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusPill value={user.isVerified ? "ok" : "pending"} />
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="font-mono text-xs">
                          {formatNumber(user.emailStats?.total)}
                        </span>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {formatNumber(user.emailStats?.sent)} sent ·{" "}
                          {formatNumber(user.emailStats?.failed)} failed
                        </p>
                      </TableCell>
                      <TableCell className="hidden text-[11px] text-muted-foreground lg:table-cell">
                        {user.lastLoginAt ? formatRelative(user.lastLoginAt) : "never"}
                        {user.lastLoginIp && (
                          <p className="font-mono text-[10px]">{user.lastLoginIp}</p>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-[11px] text-muted-foreground lg:table-cell">
                        {formatRelative(user.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Button asChild variant="ghost" size="icon" className="size-8">
                          <Link to={`/console/users/${user._id}`} aria-label={`Inspect ${user.email}`}>
                            <IconExternalLink className="size-3.5" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-muted-foreground">
                {formatNumber(data.total)} accounts · page {data.page} of {data.pages || 1}
              </p>
              <Pagination className="mx-0 w-auto justify-start">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      onClick={(event) => {
                        event.preventDefault();
                        setPage((current) => Math.max(current - 1, 1));
                      }}
                      className={page <= 1 ? "pointer-events-none opacity-50" : ""}
                    />
                  </PaginationItem>
                  <PaginationItem>
                    <span className="px-3 font-mono text-[11px] text-muted-foreground">
                      {page} / {data.pages || 1}
                    </span>
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      onClick={(event) => {
                        event.preventDefault();
                        setPage((current) => Math.min(current + 1, data.pages || 1));
                      }}
                      className={page >= (data.pages || 1) ? "pointer-events-none opacity-50" : ""}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </>
        )}
      </div>
    </>
  );
}
