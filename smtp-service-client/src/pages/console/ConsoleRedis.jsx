import React, { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  IconAlertTriangle,
  IconDatabase,
  IconEdit,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconWaveSine,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import StatCard from "@/components/console/stat-card";
import { formatRelative } from "@/components/console/format";
import {
  useConsoleCreateRedisConfigMutation,
  useConsoleDeleteRedisConfigMutation,
  useConsoleRedisConfigsQuery,
  useConsoleTestRedisConfigMutation,
  useConsoleUpdateRedisConfigMutation,
} from "@/hooks/useConsoleQueries";

const ROLE_ORDER = { user: 0, employee: 1, admin: 2, administrative: 3 };

const EMPTY_FORM = {
  name: "",
  connectionMode: "url",
  url: "",
  host: "",
  port: "6379",
  username: "",
  password: "",
  tls: true,
  priority: "100",
  enabled: true,
  isPrimary: false,
  notes: "",
};

function FormSwitch({ id, label, hint, checked, onCheckedChange, disabled }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-input px-3 py-2">
      <div>
        <Label htmlFor={id} className="text-xs">
          {label}
        </Label>
        {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
      />
    </div>
  );
}

function SourceBadge({ value }) {
  return (
    <Badge variant="outline" className="font-mono text-[10px] uppercase">
      {value || "memory"}
    </Badge>
  );
}

export default function ConsoleRedis() {
  const { role } = useOutletContext();
  const canView = (ROLE_ORDER[role] ?? 0) >= ROLE_ORDER.admin;
  const canManage = (ROLE_ORDER[role] ?? 0) >= ROLE_ORDER.administrative;

  const query = useConsoleRedisConfigsQuery(canView);
  const createMutation = useConsoleCreateRedisConfigMutation();
  const updateMutation = useConsoleUpdateRedisConfigMutation();
  const deleteMutation = useConsoleDeleteRedisConfigMutation();
  const testMutation = useConsoleTestRedisConfigMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [viewNotes, setViewNotes] = useState(null);

  useEffect(() => {
    if (!formOpen) return;
    if (editing) {
      setForm({
        name: editing.name || "",
        connectionMode: "url",
        url: "",
        host: "",
        port: "6379",
        username: "",
        password: "",
        tls: true,
        priority: String(editing.priority ?? 100),
        enabled: Boolean(editing.enabled),
        isPrimary: Boolean(editing.isPrimary),
        notes: editing.notes || "",
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [formOpen, editing]);

  const items = query.data?.items || [];
  const status = query.data?.status;
  const environmentFallback = query.data?.environmentFallback;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setFormOpen(true);
  };

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const onSubmit = (event) => {
    event.preventDefault();
    const payload = {
      name: form.name.trim(),
      priority: Number(form.priority) || 0,
      enabled: form.enabled,
      isPrimary: form.isPrimary,
      notes: form.notes.trim(),
    };
    if (form.connectionMode === "url") {
      if (form.url.trim()) payload.url = form.url.trim();
    } else {
      payload.connection = {
        socket: {
          host: form.host.trim(),
          port: Number(form.port),
          tls: form.tls,
        },
        username: form.username.trim(),
        password: form.password,
      };
    }

    if (editing) {
      updateMutation.mutate(
        { id: editing.id, payload },
        { onSuccess: () => setFormOpen(false) },
      );
    } else {
      createMutation.mutate(payload, { onSuccess: () => setFormOpen(false) });
    }
  };

  if (!canView) {
    return (
      <>
        <PageHeader
          eyebrow="Infrastructure"
          title="Redis connections"
          description="Manage the Redis backends used for rate limiting, caching, and sessions."
        />
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <Alert variant="destructive">
            <IconAlertTriangle className="size-4" />
            <AlertTitle>Administrator access required</AlertTitle>
            <AlertDescription>
              Ask an administrator to grant you console access before managing Redis
              connections.
            </AlertDescription>
          </Alert>
        </div>
      </>
    );
  }

  const busy =
    updateMutation.isPending || createMutation.isPending || deleteMutation.isPending;

  return (
    <>
      <PageHeader
        eyebrow="Infrastructure"
        title="Redis connections"
        description="Store multiple Redis endpoints in the database, encrypted at rest. Both APIs try them in priority order and fall back to in-memory limits only when every connection fails."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => query.refetch()}
              disabled={query.isFetching}
            >
              <IconRefresh className={`size-4 ${query.isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {canManage && (
              <Button size="sm" className="gap-1.5" onClick={openCreate}>
                <IconPlus className="size-4" />
                Add connection
              </Button>
            )}
          </div>
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {query.isError ? (
          <ErrorState
            description={query.error?.message || "Unable to load Redis connections."}
            onRetry={() => query.refetch()}
            retrying={query.isFetching}
          />
        ) : query.isLoading ? (
          <ListSkeleton rows={4} />
        ) : (
          <div className="space-y-6">
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                label="Active backend"
                value={status?.backend || "unknown"}
                hint={status?.activeConnection || "No active Redis connection"}
                icon={IconWaveSine}
                tone={status?.ready ? "text-emerald-600" : "text-amber-600"}
              />
              <StatCard
                label="Source"
                value={status?.source || "memory"}
                hint={
                  status?.source === "database"
                    ? "managed from this console"
                    : status?.source === "environment"
                      ? "REDIS_URL fallback"
                      : "in-process fallback"
                }
                icon={IconDatabase}
              />
              <StatCard
                label="Connections"
                value={String(items.length)}
                hint={`${items.filter((item) => item.enabled).length} enabled`}
                icon={IconDatabase}
              />
              <StatCard
                label="Last error"
                value={status?.lastError ? "Reported" : "None"}
                hint={status?.lastError || "No connection errors recorded"}
                icon={IconAlertTriangle}
                tone={status?.lastError ? "text-destructive" : "text-emerald-600"}
              />
            </section>

            {status?.lastError && (
              <Alert variant="destructive">
                <IconAlertTriangle className="size-4" />
                <AlertTitle>Redis is running on the fallback backend</AlertTitle>
                <AlertDescription className="font-mono text-[11px]">
                  {status.lastError}
                </AlertDescription>
              </Alert>
            )}

            {environmentFallback && (
              <p className="text-xs text-muted-foreground">
                A <span className="font-mono">REDIS_URL</span> is also configured as an
                environment fallback. Database connections are tried first.
              </p>
            )}

            <Card className="shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between border-b border-border">
                <CardTitle className="text-sm">Stored connections</CardTitle>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {canManage ? "administrative" : "read-only"}
                </Badge>
              </CardHeader>
              <CardContent className="p-0">
                {items.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={IconDatabase}
                      title="No database-managed connections"
                      description="Add a Redis connection to stop relying on the environment variable. The environment URL, if present, stays as a fallback."
                      action={
                        canManage ? (
                          <Button size="sm" onClick={openCreate} className="gap-1.5">
                            <IconPlus className="size-4" />
                            Add connection
                          </Button>
                        ) : null
                      }
                    />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Connection</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Priority</TableHead>
                        <TableHead>Last test</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-medium">{item.name}</span>
                              {item.isPrimary && (
                                <Badge variant="outline" className="font-mono text-[10px]">
                                  primary
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">
                              {item.urlPreview}
                            </p>
                            {item.notes && (
                              <div className="mt-1 flex min-w-0 items-center gap-2">
                                <p className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                                  {item.notes}
                                </p>
                                <Button
                                  type="button"
                                  variant="link"
                                  size="sm"
                                  className="h-auto shrink-0 p-0 text-[11px]"
                                  onClick={() => setViewNotes(item)}
                                >
                                  View
                                </Button>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1.5">
                              <StatusPill value={item.enabled ? "ok" : "closed"} />
                              <span className="sr-only">
                                {item.enabled ? "Enabled" : "Disabled"}
                              </span>
                              {item.lastTestStatus && (
                                <StatusPill value={item.lastTestStatus} />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono text-[11px]">
                            {item.priority}
                          </TableCell>
                          <TableCell className="font-mono text-[11px] text-muted-foreground">
                            {item.lastTestedAt ? (
                              <div>
                                <p>{formatRelative(item.lastTestedAt)}</p>
                                {item.lastTestLatencyMs != null && (
                                  <p className="text-[10px]">
                                    {item.lastTestLatencyMs} ms
                                  </p>
                                )}
                              </div>
                            ) : (
                              "never"
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 px-2 text-[11px]"
                                disabled={testMutation.isPending}
                                onClick={() => testMutation.mutate(item.id)}
                              >
                                <IconWaveSine className="size-3.5" />
                                Test
                              </Button>
                              {canManage && (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 gap-1 px-2 text-[11px]"
                                    onClick={() => openEdit(item)}
                                  >
                                    <IconEdit className="size-3.5" />
                                    Edit
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 gap-1 px-2 text-[11px] text-destructive hover:text-destructive"
                                    onClick={() => setDeleteTarget(item)}
                                  >
                                    <IconTrash className="size-3.5" />
                                    Remove
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <p className="text-xs text-muted-foreground">
              Credentials are encrypted with <span className="font-mono">APP_ENCRYPTION_KEY</span>{" "}
              before they are written to MongoDB. The email API reads the same list through an
              internal, secret-authenticated endpoint, so one change applies to both servers.
            </p>
          </div>
        )}
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Redis connection" : "Add Redis connection"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Leave the URL blank to keep the stored credential unchanged, or enter socket details to replace it."
                : "Use a Redis URL or enter the socket and optional credentials. Secrets are encrypted before storage."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="redis-name">Name</Label>
              <Input
                id="redis-name"
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                placeholder="Primary cache"
                maxLength={80}
                required
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={form.connectionMode === "url" ? "default" : "outline"}
                aria-pressed={form.connectionMode === "url"}
                onClick={() => update("connectionMode", "url")}
              >
                Connection URL
              </Button>
              <Button
                type="button"
                size="sm"
                variant={form.connectionMode === "socket" ? "default" : "outline"}
                aria-pressed={form.connectionMode === "socket"}
                onClick={() => update("connectionMode", "socket")}
              >
                Socket details
              </Button>
            </div>

            {form.connectionMode === "url" ? (
              <div className="space-y-2">
                <Label htmlFor="redis-url">
                  Connection URL {editing && <span className="text-muted-foreground">(optional)</span>}
                </Label>
                <Input
                  id="redis-url"
                  value={form.url}
                  onChange={(event) => update("url", event.target.value)}
                  placeholder="rediss://default:password@host:6379"
                  autoComplete="off"
                  spellCheck={false}
                  required={!editing}
                />
              </div>
            ) : (
              <div className="space-y-4 rounded-lg border border-border p-3">
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
                  <div className="space-y-2">
                    <Label htmlFor="redis-host">Socket host</Label>
                    <Input
                      id="redis-host"
                      value={form.host}
                      onChange={(event) => update("host", event.target.value)}
                      placeholder="redis.example.com"
                      autoComplete="off"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="redis-port">Port</Label>
                    <Input
                      id="redis-port"
                      type="number"
                      min="1"
                      max="65535"
                      value={form.port}
                      onChange={(event) => update("port", event.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="redis-username">Username (optional)</Label>
                    <Input
                      id="redis-username"
                      value={form.username}
                      onChange={(event) => update("username", event.target.value)}
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="redis-password">Password (optional)</Label>
                    <Input
                      id="redis-password"
                      type="password"
                      value={form.password}
                      onChange={(event) => update("password", event.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                </div>
                <FormSwitch
                  id="redis-tls"
                  label="Use TLS"
                  hint="Creates a rediss:// connection for hosted Redis providers."
                  checked={form.tls}
                  onCheckedChange={(value) => update("tls", value)}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="redis-priority">Priority</Label>
              <Input
                id="redis-priority"
                type="number"
                min="0"
                max="10000"
                value={form.priority}
                onChange={(event) => update("priority", event.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Lower numbers are tried first. A primary connection always wins.
              </p>
            </div>

            <FormSwitch
              id="redis-enabled"
              label="Enabled"
              hint="Disabled connections are ignored by both APIs."
              checked={form.enabled}
              onCheckedChange={(value) => update("enabled", value)}
            />
            <FormSwitch
              id="redis-primary"
              label="Primary connection"
              hint="Only one connection can be primary."
              checked={form.isPrimary}
              onCheckedChange={(value) => update("isPrimary", value)}
            />

            <div className="space-y-2">
              <Label htmlFor="redis-notes">Notes</Label>
              <Textarea
                id="redis-notes"
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Provider, region, or rotation details"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : editing ? "Save changes" : "Add connection"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(viewNotes)}
        onOpenChange={(open) => !open && setViewNotes(null)}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="break-words">
              {viewNotes?.name ? `${viewNotes.name} notes` : "Connection notes"}
            </DialogTitle>
            <DialogDescription>Full notes for this Redis connection.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60dvh] overflow-y-auto rounded-md border border-border bg-muted/30 p-3">
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
              {viewNotes?.notes}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setViewNotes(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this Redis connection?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.name} will be deleted from the database immediately. Both APIs
              will reconnect to the next configured connection, or fall back to memory.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={() => {
                deleteMutation.mutate(deleteTarget.id, {
                  onSettled: () => setDeleteTarget(null),
                });
              }}
            >
              {deleteMutation.isPending ? "Removing…" : "Remove connection"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
