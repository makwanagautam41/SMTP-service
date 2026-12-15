import React, { useState } from "react";
import {
  IconArchive,
  IconCloudDownload,
  IconDatabase,
  IconLoader2,
  IconPlus,
  IconRefresh,
  IconTrash,
} from "@tabler/icons-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PageHeader from "@/components/site/page-header";
import { ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useConsoleCreateDataArchiveConnectionMutation,
  useConsoleDataArchiveConnectionsQuery,
  useConsoleDataArchiveJobsQuery,
  useConsoleDataArchiveRecordsQuery,
  useConsoleDataArchiveStatusQuery,
  useConsoleDeleteDataArchiveConnectionMutation,
  useConsoleEstimateDataArchiveMutation,
  useConsoleResumeDataArchiveJobMutation,
  useConsoleStartDataArchiveJobMutation,
  useConsoleTestDataArchiveConnectionMutation,
  useConsoleUpdateDataArchiveConnectionMutation,
} from "@/hooks/useConsoleQueries";
import { formatDate, formatNumber } from "@/components/console/format";
import { useOutletContext } from "react-router-dom";
import { toast } from "sonner";

const DATASETS = [
  ["user_emails", "User-server emails"],
  ["service_emails", "SMTP-server emails"],
  ["user_system_logs", "User-server system logs"],
  ["service_system_logs", "SMTP-server system logs"],
  ["service_logs", "SMTP-server application logs"],
];

function defaultCutoffDate() {
  return new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function latestAllowedCutoffDate() {
  return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const unit = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** unit).toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function recordSummary(record) {
  return record.subject || record.message || record.to || record.path || "Archived record";
}

export default function ConsoleDataArchive() {
  const { role } = useOutletContext();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [connectionName, setConnectionName] = useState("");
  const [connectionUrl, setConnectionUrl] = useState("");
  const [connectionEnabled, setConnectionEnabled] = useState(true);
  const [selectedConnectionId, setSelectedConnectionId] = useState("");
  const [cutoffDate, setCutoffDate] = useState(defaultCutoffDate);
  const [datasets, setDatasets] = useState(DATASETS.map(([key]) => key));
  const [confirmMoveOpen, setConfirmMoveOpen] = useState(false);
  const [confirmFetchOpen, setConfirmFetchOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const [recordDataset, setRecordDataset] = useState("user_emails");
  const [recordSearch, setRecordSearch] = useState("");
  const [recordDateFrom, setRecordDateFrom] = useState("");
  const [recordDateTo, setRecordDateTo] = useState("");
  const [recordRequest, setRecordRequest] = useState(null);
  const [estimateResult, setEstimateResult] = useState(null);

  const isAdministrative = role === "administrative";
  const statusQuery = useConsoleDataArchiveStatusQuery(isAdministrative);
  const connectionsQuery = useConsoleDataArchiveConnectionsQuery(isAdministrative);
  const jobsQuery = useConsoleDataArchiveJobsQuery(isAdministrative);
  const createConnection = useConsoleCreateDataArchiveConnectionMutation();
  const updateConnection = useConsoleUpdateDataArchiveConnectionMutation();
  const deleteConnection = useConsoleDeleteDataArchiveConnectionMutation();
  const testConnection = useConsoleTestDataArchiveConnectionMutation();
  const estimate = useConsoleEstimateDataArchiveMutation();
  const startJob = useConsoleStartDataArchiveJobMutation();
  const resumeJob = useConsoleResumeDataArchiveJobMutation();
  const recordsQuery = useConsoleDataArchiveRecordsQuery(recordRequest || {}, Boolean(recordRequest));

  const connections = connectionsQuery.data?.items || [];
  const activeConnections = connections.filter((item) => item.enabled);
  const selectedEstimateRows = estimateResult?.estimates || [];
  const estimateHasErrors = selectedEstimateRows.some((item) => item.unavailable);
  const selectedTotal = selectedEstimateRows.reduce(
    (total, item) => total + (Number(item.count) || 0),
    0,
  );
  const anyJobRunning = jobsQuery.data?.items?.some((job) =>
    ["queued", "running"].includes(job.state),
  );

  if (role !== "administrative") {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState description="This operation is restricted to administrative users." />
      </div>
    );
  }

  const resetConnectionForm = () => {
    setEditing(null);
    setConnectionName("");
    setConnectionUrl("");
    setConnectionEnabled(true);
  };

  const openNewConnection = () => {
    resetConnectionForm();
    setDialogOpen(true);
  };

  const openEditConnection = (connection) => {
    setEditing(connection);
    setConnectionName(connection.name);
    setConnectionUrl("");
    setConnectionEnabled(connection.enabled);
    setDialogOpen(true);
  };

  const saveConnection = (event) => {
    event.preventDefault();
    const payload = {
      name: connectionName.trim(),
      enabled: connectionEnabled,
      ...(connectionUrl.trim() && { url: connectionUrl.trim() }),
    };
    const mutation = editing
      ? updateConnection.mutateAsync({ id: editing.id, payload })
      : createConnection.mutateAsync({ ...payload, url: connectionUrl.trim() });
    mutation
      .then(() => {
        setDialogOpen(false);
        resetConnectionForm();
      })
      .catch((error) => toast.error(error.message || "Unable to save archive database"));
  };

  const requestEstimate = () => {
    setEstimateResult(null);
    estimate.mutate(
      { cutoffAt: `${cutoffDate}T00:00:00.000Z`, datasets },
      {
        onSuccess: (response) => setEstimateResult(response.estimate),
        onError: (error) => toast.error(error.message || "Unable to estimate archive data"),
      },
    );
  };

  const beginMove = () => {
    startJob.mutate(
      {
        connectionId: selectedConnectionId,
        cutoffAt: `${cutoffDate}T00:00:00.000Z`,
        datasets,
        confirmMove: true,
      },
      {
        onSuccess: () => {
          setConfirmMoveOpen(false);
          setEstimateResult(null);
        },
        onError: (error) => toast.error(error.message || "Unable to start archive job"),
      },
    );
  };

  const requestRecords = () => {
    setRecordRequest({
      dataset: recordDataset,
      ...(selectedConnectionId && { connectionId: selectedConnectionId }),
      ...(recordSearch.trim() && { search: recordSearch.trim() }),
      ...(recordDateFrom && { from: `${recordDateFrom}T00:00:00.000Z` }),
      ...(recordDateTo && { to: `${recordDateTo}T23:59:59.999Z` }),
      limit: 25,
    });
    setConfirmFetchOpen(false);
  };

  const toggleDataset = (key, checked) => {
    setDatasets((current) =>
      checked ? [...new Set([...current, key])] : current.filter((value) => value !== key),
    );
    setEstimateResult(null);
  };

  return (
    <>
      <PageHeader
        eyebrow="Storage operations"
        title="Data archive"
        description="Move only eligible historical email and log records to an encrypted, administrator-managed MongoDB archive."
      />
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <Alert>
          <IconDatabase className="size-4" />
          <AlertTitle>Runs on the SMTP VPS only</AlertTitle>
          <AlertDescription>
            Archive work is started manually and continues on the persistent VPS process. Active
            email deliveries and unresolved errors are excluded. The source copy is removed only
            after the destination batch checksum is verified.
          </AlertDescription>
        </Alert>

        {statusQuery.isError ? (
          <ErrorState
            description={statusQuery.error?.message || "Unable to reach the archive service on the VPS."}
            onRetry={() => statusQuery.refetch()}
            retrying={statusQuery.isFetching}
          />
        ) : statusQuery.isLoading ? (
          <ListSkeleton rows={2} />
        ) : (
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 p-4">
              <Badge variant={statusQuery.data?.status?.vpsReady ? "default" : "destructive"}>
                {statusQuery.data?.status?.vpsReady ? "VPS archive online" : "VPS unavailable"}
              </Badge>
              <Badge variant={statusQuery.data?.status?.userSourceConfigured ? "outline" : "secondary"}>
                User database{" "}
                {statusQuery.data?.status?.userSourceConfigured ? "configured on VPS" : "not configured"}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {formatNumber(statusQuery.data?.status?.connectionCount || 0)} archive databases
              </span>
              {statusQuery.data?.status?.activeJob && (
                <span className="text-xs text-muted-foreground">
                  Active job: {statusQuery.data.status.activeJob.message}
                </span>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <IconDatabase className="size-4" />
              Archive databases
            </CardTitle>
            <Button size="sm" className="gap-1.5" onClick={openNewConnection}>
              <IconPlus className="size-4" />
              Add database
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {connectionsQuery.isError ? (
              <ErrorState
                description={connectionsQuery.error?.message || "Unable to load archive databases."}
                onRetry={() => connectionsQuery.refetch()}
                retrying={connectionsQuery.isFetching}
              />
            ) : connectionsQuery.isLoading ? (
              <ListSkeleton rows={3} />
            ) : connections.length === 0 ? (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                Add and test a MongoDB archive destination to begin.
              </p>
            ) : (
              connections.map((connection) => (
                <div
                  key={connection.id}
                  className="flex flex-col gap-3 rounded-lg border border-border p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{connection.name}</p>
                      <Badge variant={connection.enabled ? "outline" : "secondary"}>
                        {connection.enabled ? "Enabled" : "Disabled"}
                      </Badge>
                      {connection.lastTestStatus && (
                        <Badge variant={connection.lastTestStatus === "ok" ? "outline" : "destructive"}>
                          {connection.lastTestStatus === "ok" ? "Connection tested" : "Connection failed"}
                        </Badge>
                      )}
                    </div>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {connection.urlPreview}
                    </p>
                    {connection.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last tested {formatDate(connection.lastTestedAt)} ·{" "}
                        {connection.lastTestMessage}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={testConnection.isPending}
                      onClick={() => testConnection.mutate(connection.id)}
                    >
                      Test
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateConnection.mutate({
                          id: connection.id,
                          payload: { enabled: !connection.enabled },
                        })
                      }
                    >
                      {connection.enabled ? "Disable" : "Enable"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEditConnection(connection)}>
                      Edit
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${connection.name}`}
                      disabled={deleteConnection.isPending}
                      onClick={() => setConfirmDeleteId(connection.id)}
                    >
                      <IconTrash className="size-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <IconArchive className="size-4" />
              Plan a manual archive
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Destination database</Label>
                <Select value={selectedConnectionId} onValueChange={setSelectedConnectionId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose a destination" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeConnections.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="archive-cutoff">Move records older than</Label>
                <Input
                  id="archive-cutoff"
                  type="date"
                  value={cutoffDate}
                  onChange={(event) => {
                    setCutoffDate(event.target.value);
                    setEstimateResult(null);
                  }}
                  max={latestAllowedCutoffDate()}
                />
                <p className="text-xs text-muted-foreground">
                  A minimum age of 30 days protects recent operational data.
                </p>
              </div>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Data types and safe eligibility rules</legend>
              <div className="grid gap-2 md:grid-cols-2">
                {DATASETS.map(([key, title]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3"
                  >
                    <Checkbox
                      checked={datasets.includes(key)}
                      onCheckedChange={(checked) => toggleDataset(key, checked === true)}
                    />
                    <span className="space-y-0.5">
                      <span className="block text-sm font-medium">{title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {key.includes("email")
                          ? "Only sent or suppressed mail; pending, sending, and failed mail stays primary."
                          : "Only routine or resolved entries; unresolved error and critical logs stay primary."}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={estimate.isPending || datasets.length === 0 || !cutoffDate}
                onClick={requestEstimate}
              >
                {estimate.isPending && <IconLoader2 className="mr-2 size-4 animate-spin" />}
                Estimate eligible data
              </Button>
              <Button
                disabled={
                  !estimateResult ||
                  estimateHasErrors ||
                  !selectedConnectionId ||
                  datasets.length === 0 ||
                  anyJobRunning ||
                  startJob.isPending
                }
                onClick={() => setConfirmMoveOpen(true)}
              >
                <IconArchive className="mr-2 size-4" />
                Start verified move
              </Button>
            </div>

            {estimateResult && (
              <div className="space-y-3 rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    Preview · {formatNumber(selectedTotal)} eligible records
                  </p>
                  <Badge variant="outline">
                    Cutoff {formatDate(estimateResult.cutoffAt)}
                  </Badge>
                </div>
                <div className="divide-y divide-border">
                  {selectedEstimateRows.map((item) => (
                    <div key={item.dataset} className="flex flex-wrap justify-between gap-2 py-2 text-xs">
                      <span>
                        {DATASETS.find(([key]) => key === item.dataset)?.[1] || item.dataset}
                        {item.unavailable && (
                          <span className="ml-2 text-destructive">· {item.unavailable}</span>
                        )}
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {item.count === null ? "Unavailable" : `${formatNumber(item.count)} · ~${formatBytes(item.approxBytes)}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="text-base">Archive jobs</CardTitle>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => jobsQuery.refetch()}
              disabled={jobsQuery.isFetching}
            >
              <IconRefresh className={`size-4 ${jobsQuery.isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {jobsQuery.isError ? (
              <ErrorState
                description={jobsQuery.error?.message || "Unable to load archive jobs."}
                onRetry={() => jobsQuery.refetch()}
                retrying={jobsQuery.isFetching}
              />
            ) : jobsQuery.isLoading ? (
              <ListSkeleton rows={3} />
            ) : !jobsQuery.data?.items?.length ? (
              <p className="text-sm text-muted-foreground">No archive jobs have been started.</p>
            ) : (
              jobsQuery.data.items.map((job) => {
                const percent = job.candidateCount
                  ? Math.min(Math.round((job.processedCount / job.candidateCount) * 100), 100)
                  : job.state === "completed" ? 100 : 0;
                return (
                  <div key={job._id} className="space-y-3 rounded-lg border border-border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{job.datasets.join(", ")}</p>
                        <p className="text-xs text-muted-foreground">
                          Started {formatDate(job.createdAt)} · cutoff {formatDate(job.cutoffAt)}
                        </p>
                      </div>
                      <Badge variant={job.state === "failed" ? "destructive" : "outline"}>
                        {job.state}
                      </Badge>
                    </div>
                    <Progress value={percent} aria-label={`Archive job ${percent}% complete`} />
                    <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                      <span>{job.message || "Preparing"}</span>
                      <span className="font-mono">
                        {formatNumber(job.processedCount)} / {formatNumber(job.candidateCount)} ·{" "}
                        {formatNumber(job.deletedCount)} removed after verification
                      </span>
                    </div>
                    {job.lastError && (
                      <p className="text-sm text-destructive">{job.lastError}</p>
                    )}
                    {["running", "queued"].includes(job.state) && (
                      <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
                        <IconLoader2 className="size-3.5 animate-spin" />
                        Records are being transferred on the VPS; this page remains usable.
                      </p>
                    )}
                    {(job.state === "failed" ||
                      (["queued", "running"].includes(job.state) &&
                        !statusQuery.data?.status?.workerActive)) && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={resumeJob.isPending}
                        onClick={() => resumeJob.mutate(job._id)}
                      >
                        {job.state === "failed" ? "Resume job" : "Restart interrupted job"}
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <IconCloudDownload className="size-4" />
              Request archived data
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Historical data is not loaded automatically. Request a filtered page when a user or
              team needs it; the lookup runs on the VPS and returns records without restoring or
              modifying the archive.
            </p>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <Label>Data type</Label>
                <Select value={recordDataset} onValueChange={setRecordDataset}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DATASETS.map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Search</Label>
                <Input
                  value={recordSearch}
                  onChange={(event) => setRecordSearch(event.target.value)}
                  placeholder="Recipient, subject, or message"
                />
              </div>
              <div className="space-y-1">
                <Label>From date</Label>
                <Input type="date" value={recordDateFrom} onChange={(event) => setRecordDateFrom(event.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>To date</Label>
                <Input type="date" value={recordDateTo} onChange={(event) => setRecordDateTo(event.target.value)} />
              </div>
            </div>
            <Button
              variant="outline"
              className="gap-1.5"
              disabled={connections.length === 0 || recordsQuery.isFetching}
              onClick={() => setConfirmFetchOpen(true)}
            >
              <IconCloudDownload className="size-4" />
              Fetch archived records
            </Button>

            {recordsQuery.isFetching && (
              <div className="space-y-2 rounded-md border border-border p-4" role="status" aria-live="polite">
                <div className="flex items-center gap-2 text-sm">
                  <IconLoader2 className="size-4 animate-spin" />
                  Request sent to the VPS; archived data is arriving…
                </div>
                <Progress value={undefined} aria-label="Fetching archived data" />
                <p className="text-xs text-muted-foreground">
                  You can continue using the console while this lookup completes.
                </p>
              </div>
            )}
            {recordsQuery.isError && (
              <p className="text-sm text-destructive">
                {recordsQuery.error?.message || "Unable to fetch archived records."}
              </p>
            )}
            {recordRequest && recordsQuery.isSuccess && (
              <div className="space-y-3 rounded-lg border border-border p-4">
                <p className="text-sm font-medium">
                  {formatNumber(recordsQuery.data?.total || 0)} archived result(s)
                </p>
                {!recordsQuery.data?.items?.length ? (
                  <p className="text-sm text-muted-foreground">No archived records match this request.</p>
                ) : (
                  recordsQuery.data.items.map((record, index) => (
                    <details
                      key={`${record._id}-${index}`}
                      className="rounded-md border border-border p-3"
                    >
                      <summary className="cursor-pointer text-sm">
                        <span className="font-medium">{recordSummary(record)}</span>
                        <span className="ml-2 font-mono text-xs text-muted-foreground">
                          {formatDate(record.createdAt || record.timestamp || record.time)}
                        </span>
                      </summary>
                      <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3 font-mono text-xs">
                        {JSON.stringify(record, null, 2)}
                      </pre>
                    </details>
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetConnectionForm();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit archive database" : "Add archive database"}</DialogTitle>
            <DialogDescription>
              MongoDB credentials are encrypted by the SMTP VPS before storage and are never
              returned to the browser.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={saveConnection}>
            <div className="space-y-2">
              <Label htmlFor="archive-name">Name</Label>
              <Input
                id="archive-name"
                value={connectionName}
                onChange={(event) => setConnectionName(event.target.value)}
                maxLength={80}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="archive-url">MongoDB URL</Label>
              <Input
                id="archive-url"
                type="password"
                value={connectionUrl}
                onChange={(event) => setConnectionUrl(event.target.value)}
                placeholder={editing ? "Leave blank to keep existing URL" : "mongodb+srv://…"}
                autoComplete="new-password"
                required={!editing}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={connectionEnabled} onCheckedChange={(checked) => setConnectionEnabled(checked === true)} />
              Allow new archive jobs to write to this database
            </label>
            <DialogFooter>
              <Button
                type="submit"
                disabled={createConnection.isPending || updateConnection.isPending}
              >
                {(createConnection.isPending || updateConnection.isPending) && (
                  <IconLoader2 className="mr-2 size-4 animate-spin" />
                )}
                Save database
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmMoveOpen} onOpenChange={setConfirmMoveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move and remove source records?</AlertDialogTitle>
            <AlertDialogDescription>
              {formatNumber(selectedTotal)} eligible records will be copied to the selected MongoDB
              database in small batches. Each batch is checksum-verified before its source records
              are deleted. Active deliveries and unresolved errors are excluded. This job is not
              scheduled and starts only after this confirmation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={startJob.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={startJob.isPending} onClick={beginMove}>
              {startJob.isPending ? "Starting…" : "Start verified move"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmFetchOpen} onOpenChange={setConfirmFetchOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Fetch archived data?</AlertDialogTitle>
            <AlertDialogDescription>
              The selected records will be requested from the archive database on the VPS. This
              read does not restore, change, or delete archived data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={requestRecords}>Fetch records</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(confirmDeleteId)}
        onOpenChange={(open) => !open && setConfirmDeleteId("")}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove archive database configuration?</AlertDialogTitle>
            <AlertDialogDescription>
              A connection with archived data cannot be removed. Disable it instead to preserve
              access to existing records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteConnection.isPending}
              onClick={() =>
                deleteConnection.mutate(confirmDeleteId, {
                  onSettled: () => setConfirmDeleteId(""),
                })
              }
            >
              Remove configuration
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
