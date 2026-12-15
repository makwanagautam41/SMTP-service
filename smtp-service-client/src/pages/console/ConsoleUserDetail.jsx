import React, { useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import {
  IconArrowLeft,
  IconKey,
  IconMail,
  IconMessages,
  IconShieldCheck,
  IconTemplate,
  IconUser,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import StatCard from "@/components/console/stat-card";
import StatusPill from "@/components/console/status-pill";
import { ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useConsoleUpdateUserAccessMutation,
  useConsoleUserQuery,
} from "@/hooks/useConsoleQueries";
import { formatDate, formatNumber, formatRelative } from "@/components/console/format";

const ROLES = ["user", "employee", "admin", "administrative"];

export default function ConsoleUserDetail() {
  const { id } = useParams();
  const { role: actorRole } = useOutletContext();
  const { data, isLoading, isError, error, refetch, isFetching } =
    useConsoleUserQuery(id);
  const updateAccess = useConsoleUpdateUserAccessMutation(id);

  const user = data?.user;
  const [role, setRole] = useState("user");
  const [adminAccess, setAdminAccess] = useState(false);

  useEffect(() => {
    if (user) {
      setRole(user.role || "user");
      setAdminAccess(Boolean(user.adminAccess));
    }
  }, [user]);

  const canEdit = actorRole === "administrative";
  const emailStats = data?.stats?.emails || {};
  const emailTotal = Object.values(emailStats).reduce(
    (sum, count) => sum + Number(count || 0),
    0,
  );

  return (
    <>
      <PageHeader
        eyebrow="Account inspection"
        title={user?.name || "User detail"}
        description={user?.email}
        actions={
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link to="/console/users">
              <IconArrowLeft className="size-3.5" />
              All users
            </Link>
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {isError ? (
          <ErrorState
            description={error?.message || "Unable to load this account."}
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : isLoading || !user ? (
          <ListSkeleton rows={5} />
        ) : (
          <div className="space-y-6">
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                label="Emails"
                value={formatNumber(emailTotal)}
                hint={`${formatNumber(emailStats.sent)} sent · ${formatNumber(emailStats.failed)} failed`}
                icon={IconMail}
              />
              <StatCard
                label="API keys"
                value={formatNumber(data.stats.apiKeys)}
                hint="Active and historical"
                icon={IconKey}
              />
              <StatCard
                label="Credentials"
                value={formatNumber(data.stats.credentials)}
                hint={`${formatNumber(data.stats.templates)} templates`}
                icon={IconShieldCheck}
              />
              <StatCard
                label="Tickets"
                value={formatNumber(data.stats.tickets)}
                hint="Support conversations"
                icon={IconMessages}
              />
            </section>

            <section className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <IconUser className="size-4 text-muted-foreground" />
                    Account
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-4 text-xs">
                  {[
                    ["ID", user._id],
                    ["Role", <StatusPill key="role" value={user.role || "user"} />],
                    ["Verified", <StatusPill key="verified" value={user.isVerified ? "ok" : "pending"} />],
                    ["Console access", user.adminAccess ? "enabled" : "disabled"],
                    ["Joined", formatDate(user.createdAt)],
                    ["Last login", user.lastLoginAt ? formatDate(user.lastLoginAt) : "never"],
                    ["Last IP", user.lastLoginIp || "—"],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="text-right font-mono text-[11px]">{value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="shadow-xs lg:col-span-2">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">Administrative access</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <p className="text-xs text-muted-foreground">
                    Console roles are employee, admin, and administrative. Only administrative
                    operators can change another account&apos;s access. Any change revokes that
                    user&apos;s active console sessions.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="user-role">Role</Label>
                      <Select value={role} onValueChange={setRole} disabled={!canEdit}>
                        <SelectTrigger id="user-role">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map((item) => (
                            <SelectItem key={item} value={item}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="console-access">Console access</Label>
                      <div className="flex h-9 items-center justify-between rounded-md border border-input px-3">
                        <span className="text-xs text-muted-foreground">
                          {adminAccess ? "Enabled" : "Disabled"}
                        </span>
                        <Switch
                          id="console-access"
                          checked={adminAccess}
                          onCheckedChange={setAdminAccess}
                          disabled={!canEdit}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {canEdit ? "administrative privileges required" : "read-only for your role"}
                    </Badge>
                    <Button
                      size="sm"
                      disabled={!canEdit || updateAccess.isPending}
                      onClick={() =>
                        updateAccess.mutate({ role, adminAccess })
                      }
                    >
                      {updateAccess.isPending ? "Saving…" : "Save access"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </section>

            <section className="grid gap-4 lg:grid-cols-2">
              <Card className="shadow-xs lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border">
                  <CardTitle className="text-sm">Recent email activity</CardTitle>
                  <Link to={`/console/emails?userId=${user._id}`} className="text-xs text-muted-foreground hover:text-foreground">
                    View all
                  </Link>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Recipient</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden md:table-cell">Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.recentEmails.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">
                            No emails for this account.
                          </TableCell>
                        </TableRow>
                      ) : (
                        data.recentEmails.map((email) => (
                          <TableRow key={email._id}>
                            <TableCell className="font-mono text-[11px]">{email.to}</TableCell>
                            <TableCell className="max-w-[220px] truncate text-xs">
                              {email.subject}
                            </TableCell>
                            <TableCell>
                              <StatusPill value={email.status} />
                            </TableCell>
                            <TableCell className="hidden text-[11px] text-muted-foreground md:table-cell">
                              {formatRelative(email.createdAt)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <IconMail className="size-4 text-muted-foreground" />
                    Email status breakdown
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-4">
                  {Object.keys(emailStats).length === 0 ? (
                    <p className="text-xs text-muted-foreground">No email history.</p>
                  ) : (
                    Object.entries(emailStats).map(([status, count]) => (
                      <div key={status} className="flex items-center justify-between">
                        <StatusPill value={status} />
                        <span className="font-mono text-xs">{formatNumber(count)}</span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <IconTemplate className="size-4 text-muted-foreground" />
                    API keys and credentials
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  {(data.apiKeys || []).length === 0 && (data.credentials || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">No keys or credentials.</p>
                  ) : (
                    <>
                      {(data.apiKeys || []).map((key) => (
                        <div key={key._id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium">{key.name || "Unnamed key"}</p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {key.usageCount || 0} uses · {key.lastUsedAt ? formatRelative(key.lastUsedAt) : "never used"}
                            </p>
                          </div>
                          <StatusPill value={key.active ? "ok" : "closed"} />
                        </div>
                      ))}
                      {(data.credentials || []).map((credential) => (
                        <div key={credential._id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium">{credential.appName}</p>
                            <p className="truncate font-mono text-[10px] text-muted-foreground">
                              {credential.appUserEmail}
                            </p>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </CardContent>
              </Card>
            </section>

            <section className="grid gap-4 lg:grid-cols-2">
              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">Recent account logs</CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-border p-0">
                  {(data.recentLogs || []).length === 0 ? (
                    <p className="p-5 text-xs text-muted-foreground">No logs for this account.</p>
                  ) : (
                    data.recentLogs.map((log) => (
                      <div key={log._id} className="flex items-start gap-2 p-3">
                        <StatusPill value={log.level} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs">{log.message}</p>
                          <p className="font-mono text-[10px] text-muted-foreground">
                            {formatDate(log.timestamp)} · {log.category} · {log.path}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-xs">
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-sm">Support history</CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-border p-0">
                  {(data.tickets || []).length === 0 ? (
                    <p className="p-5 text-xs text-muted-foreground">No support tickets.</p>
                  ) : (
                    data.tickets.map((ticket) => (
                      <Link
                        key={ticket._id}
                        to={`/console/support/${ticket._id}`}
                        className="flex items-center justify-between gap-2 p-3 hover:bg-muted/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">{ticket.subject}</p>
                          <p className="font-mono text-[10px] text-muted-foreground">
                            {ticket.ticketNumber}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <StatusPill value={ticket.priority} />
                          <StatusPill value={ticket.status} />
                        </div>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
