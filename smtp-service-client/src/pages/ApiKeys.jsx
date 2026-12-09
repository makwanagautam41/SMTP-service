import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  IconAlertCircle,
  IconCheck,
  IconCopy,
  IconDotsVertical,
  IconKey,
  IconLoader2,
  IconLock,
  IconPencil,
  IconPlus,
  IconToggleLeft,
  IconToggleRight,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PageHeader from "@/components/site/page-header";
import ConfirmAlertDialog from "@/components/shared/ConfirmAlertDialog";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useApiKeysQuery,
  useCreateApiKeyMutation,
  useDeleteApiKeyMutation,
  useToggleApiKeyMutation,
  useUpdateApiKeyMutation,
} from "@/hooks/useApiKeyQueries";
import { useCredentialsQuery } from "@/hooks/useCredentialQueries";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

export default function ApiKeys() {
  const { getParam, setParams } = useRouteQuery();
  const {
    data: apiKeys = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useApiKeysQuery();
  const { data: credentials = [], isLoading: credsLoading } = useCredentialsQuery();

  const createMutation = useCreateApiKeyMutation();
  const updateMutation = useUpdateApiKeyMutation();
  const toggleMutation = useToggleApiKeyMutation();
  const deleteMutation = useDeleteApiKeyMutation();

  const modalParam = getParam("modal");
  const editId = getParam("edit");
  const deleteId = getParam("delete");

  const editingKey = editId
    ? apiKeys.find((k) => String(k._id) === String(editId)) || null
    : null;
  const dialogOpen = modalParam === "create" || Boolean(editingKey);
  const deleteTarget = deleteId
    ? apiKeys.find((k) => String(k._id) === String(deleteId)) || null
    : null;

  const [nameInput, setNameInput] = useState("");
  const [selectedCredId, setSelectedCredId] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    if (editingKey) {
      setNameInput(editingKey.name || "");
      setSelectedCredId(editingKey.appCredential?._id || credentials[0]?._id || "");
    } else if (modalParam === "create") {
      setNameInput("");
      setSelectedCredId(credentials[0]?._id || "");
    }
  }, [editingKey, modalParam, credentials]);

  const closeDialog = () => {
    setParams({ modal: null, edit: null }, { replace: true });
    setNameInput("");
  };

  const openCreateDialog = () => {
    setNameInput("");
    setSelectedCredId(credentials[0]?._id || "");
    setParams({ modal: "create", edit: null });
  };

  const openEditDialog = (keyItem) => {
    setParams({ edit: keyItem._id, modal: null });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      toast.error("API key name is required.");
      return;
    }
    if (!selectedCredId) {
      toast.error("Please select an App Credential.");
      return;
    }

    if (editingKey) {
      await updateMutation.mutateAsync({
        id: editingKey._id,
        payload: { name: trimmedName, appCredentialId: selectedCredId },
      });
    } else {
      await createMutation.mutateAsync({
        name: trimmedName,
        appCredentialId: selectedCredId,
      });
    }

    closeDialog();
  };

  const handleCopy = async (id, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      toast.success("API key copied");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error("Failed to copy API key");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteMutation.mutateAsync(deleteTarget._id);
    setParams({ delete: null }, { replace: true });
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHeader
        eyebrow="Developer Access"
        title="API Keys"
        description="Create scoped keys bound to specific App Credentials to authenticate REST and SSE requests."
        actions={
          <Button
            size="sm"
            onClick={openCreateDialog}
            disabled={!credsLoading && credentials.length === 0}
            className="gap-1.5"
          >
            <IconPlus className="size-4" />
            Generate key
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {!credsLoading && credentials.length === 0 && (
          <Alert>
            <IconAlertCircle className="size-4" />
            <AlertTitle>App Credential required</AlertTitle>
            <AlertDescription>
              You need at least one configured App Credential before generating an API key.{" "}
              <Link to="/app-credentials" className="underline font-medium">
                Configure App Credentials
              </Link>
            </AlertDescription>
          </Alert>
        )}

        <div className="flex items-center justify-between">
          <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Issued Keys ({isLoading ? "..." : apiKeys.length})
          </h2>
        </div>

        {isLoading ? (
          <ListSkeleton rows={3} />
        ) : isError ? (
          <ErrorState
            title="Could not load API keys"
            description={error?.message || "An unexpected error occurred."}
            onRetry={refetch}
            retrying={isFetching}
          />
        ) : apiKeys.length === 0 ? (
          <EmptyState
            icon={IconKey}
            title="No API keys yet"
            description={
              credentials.length === 0
                ? "Add an App Credential first, then generate your first API key."
                : "Generate your first API key bound to an App Credential to start sending emails."
            }
            action={
              credentials.length > 0 ? (
                <Button size="sm" onClick={openCreateDialog} className="gap-1.5">
                  <IconPlus className="size-4" />
                  Generate your first key
                </Button>
              ) : (
                <Button asChild size="sm" variant="outline">
                  <Link to="/app-credentials">Add App Credential</Link>
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-3">
            {apiKeys.map((k) => {
              const isCopied = copiedId === k._id;
              const cred = k.appCredential;
              return (
                <Card
                  key={k._id}
                  className="p-4 sm:p-5 shadow-xs hover:border-foreground/20 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-foreground truncate">
                          {k.name || "Untitled key"}
                        </span>
                        <Badge
                          variant={k.active ? "default" : "secondary"}
                          className="text-[10px] uppercase font-mono"
                        >
                          {k.active ? "Active" : "Inactive"}
                        </Badge>
                        {cred ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono gap-1 max-w-full"
                          >
                            <IconLock className="size-3 shrink-0" />
                            <span className="truncate">
                              {cred.appName} ({cred.appUserEmail})
                            </span>
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] font-mono text-muted-foreground">
                            Default sender
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <code className="bg-muted px-2.5 py-1 rounded border border-border font-mono text-xs text-muted-foreground truncate max-w-xs sm:max-w-lg">
                          {k.key}
                        </code>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => handleCopy(k._id, k.key)}
                          className="gap-1 font-mono shrink-0"
                        >
                          {isCopied ? (
                            <IconCheck className="size-3.5" />
                          ) : (
                            <IconCopy className="size-3.5" />
                          )}
                          {isCopied ? "Copied" : "Copy"}
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground font-mono">
                        <span>Created {new Date(k.createdAt).toLocaleDateString()}</span>
                        <span>Requests: {(k.usageCount || 0).toLocaleString()}</span>
                        {k.lastUsedAt && (
                          <span>
                            Last used {new Date(k.lastUsedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label={`Options for ${k.name}`}
                          >
                            <IconDotsVertical className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleCopy(k._id, k.key)}>
                            <IconCopy className="size-4" />
                            Copy API key
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(k)}>
                            <IconPencil className="size-4" />
                            Edit key &amp; credential
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleMutation.mutate(k._id)}>
                            {k.active ? (
                              <>
                                <IconToggleLeft className="size-4" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <IconToggleRight className="size-4" />
                                Activate
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setParams({ delete: k._id })}
                          >
                            <IconTrash className="size-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Key Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingKey ? "Edit API Key" : "Generate API Key"}</DialogTitle>
            <DialogDescription>
              Choose a descriptive label and select which App Credential this key will send
              emails through.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="apikey-name">Key name</Label>
              <Input
                id="apikey-name"
                placeholder="e.g. Production Auth Service"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>App Credential (Sender Identity)</Label>
              <Select value={selectedCredId} onValueChange={setSelectedCredId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select an App Credential" />
                </SelectTrigger>
                <SelectContent>
                  {credentials.map((cred) => (
                    <SelectItem key={cred._id} value={cred._id}>
                      {cred.appName} — {cred.appUserEmail}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeDialog}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSaving || !selectedCredId}
                className="gap-1.5"
              >
                {isSaving && <IconLoader2 className="size-4 animate-spin" />}
                {editingKey ? "Save changes" : "Generate key"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Shared Delete Confirmation AlertDialog */}
      <ConfirmAlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setParams({ delete: null }, { replace: true });
        }}
        onConfirm={handleConfirmDelete}
        loading={deleteMutation.isPending}
        title="Delete API Key"
        description={`Are you sure you want to permanently delete "${deleteTarget?.name || "this key"}"? Any service using this key will immediately receive 403 errors.`}
        confirmLabel="Delete key"
      />
    </main>
  );
}
