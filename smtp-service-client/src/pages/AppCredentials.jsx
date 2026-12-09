import React, { useEffect, useState } from "react";
import {
  IconDotsVertical,
  IconEye,
  IconEyeOff,
  IconLoader2,
  IconLock,
  IconMail,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import PageHeader from "@/components/site/page-header";
import ConfirmAlertDialog from "@/components/shared/ConfirmAlertDialog";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/StateViews";
import {
  useCreateCredentialMutation,
  useCredentialsQuery,
  useDecryptCredentialMutation,
  useDeleteCredentialMutation,
  useUpdateCredentialMutation,
} from "@/hooks/useCredentialQueries";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

const EMPTY_FORM = {
  appName: "",
  appUserEmail: "",
  appPassword: "",
};

export default function AppCredentials() {
  const { getParam, setParams } = useRouteQuery();
  const { data: credentials = [], isLoading, isError, error, refetch, isFetching } =
    useCredentialsQuery();
  const createMutation = useCreateCredentialMutation();
  const updateMutation = useUpdateCredentialMutation();
  const deleteMutation = useDeleteCredentialMutation();
  const decryptMutation = useDecryptCredentialMutation();

  const modalParam = getParam("modal");
  const editId = getParam("edit");
  const deleteId = getParam("delete");

  const editingCredential = editId
    ? credentials.find((c) => String(c._id) === String(editId)) || null
    : null;
  const formDialogOpen = modalParam === "create" || Boolean(editingCredential);
  const deleteTarget = deleteId
    ? credentials.find((c) => String(c._id) === String(deleteId)) || null
    : null;

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [revealedMap, setRevealedMap] = useState({});
  const [revealingId, setRevealingId] = useState(null);

  useEffect(() => {
    if (editingCredential) {
      setFormData({
        appName: editingCredential.appName || "",
        appUserEmail: editingCredential.appUserEmail || "",
        appPassword: "",
      });
    } else if (modalParam === "create") {
      setFormData(EMPTY_FORM);
    }
  }, [editingCredential, modalParam]);

  const closeFormDialog = () => {
    setParams({ modal: null, edit: null }, { replace: true });
    setFormData(EMPTY_FORM);
  };

  const openCreateDialog = () => {
    setFormData(EMPTY_FORM);
    setParams({ modal: "create", edit: null });
  };

  const openEditDialog = (cred) => {
    setParams({ edit: cred._id, modal: null });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const appName = formData.appName.trim();
    const appUserEmail = formData.appUserEmail.trim().toLowerCase();
    const appPassword = formData.appPassword.trim();

    if (!appName || !appUserEmail) {
      toast.error("App name and sender email are required.");
      return;
    }

    if (!editingCredential && !appPassword) {
      toast.error("Google App Password is required.");
      return;
    }

    if (editingCredential) {
      const payload = { appName, appUserEmail };
      if (appPassword) payload.appPassword = appPassword;
      await updateMutation.mutateAsync({ id: editingCredential._id, payload });
      setRevealedMap((prev) => {
        const next = { ...prev };
        delete next[editingCredential._id];
        return next;
      });
    } else {
      await createMutation.mutateAsync({ appName, appUserEmail, appPassword });
    }

    closeFormDialog();
  };

  const handleToggleReveal = async (credId) => {
    if (revealedMap[credId]) {
      setRevealedMap((prev) => {
        const next = { ...prev };
        delete next[credId];
        return next;
      });
      return;
    }

    setRevealingId(credId);
    try {
      const res = await decryptMutation.mutateAsync(credId);
      const plain =
        typeof res === "string"
          ? res
          : res?.decryptedAppPassword || res?.password || "";
      if (!plain) {
        toast.error("Unable to decrypt app password.");
        return;
      }
      setRevealedMap((prev) => ({ ...prev, [credId]: plain }));
    } finally {
      setRevealingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteMutation.mutateAsync(deleteTarget._id);
    setParams({ delete: null }, { replace: true });
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHeader
        eyebrow="SMTP Identities"
        title="App Credentials"
        description="Configure one or more SMTP sender accounts. Passwords are stored encrypted with AES-256-GCM."
        actions={
          <Button size="sm" onClick={openCreateDialog} className="gap-1.5">
            <IconPlus className="size-4" />
            Add credential
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Configured Credentials ({isLoading ? "..." : credentials.length})
          </h2>
        </div>

        {isLoading ? (
          <ListSkeleton rows={3} />
        ) : isError ? (
          <ErrorState
            title="Could not load app credentials"
            description={error?.message || "An unexpected error occurred."}
            onRetry={refetch}
            retrying={isFetching}
          />
        ) : credentials.length === 0 ? (
          <EmptyState
            icon={IconLock}
            title="No app credentials yet"
            description="Add an SMTP sending identity before issuing API keys for your applications."
            action={
              <Button size="sm" onClick={openCreateDialog} className="gap-1.5">
                <IconPlus className="size-4" />
                Add your first credential
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {credentials.map((cred) => {
              const isRevealed = Boolean(revealedMap[cred._id]);
              const isRevealingThis = revealingId === cred._id;
              return (
                <Card
                  key={cred._id}
                  className="p-5 shadow-xs hover:border-foreground/20 transition-colors flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-foreground truncate">
                          {cred.appName}
                        </h3>
                        <p className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground mt-1 break-all">
                          <IconMail className="size-3.5 shrink-0" />
                          <span>{cred.appUserEmail}</span>
                        </p>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Options for ${cred.appName}`}
                          >
                            <IconDotsVertical className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleToggleReveal(cred._id)}>
                            {isRevealed ? (
                              <>
                                <IconEyeOff className="size-4" />
                                Hide password
                              </>
                            ) : (
                              <>
                                <IconEye className="size-4" />
                                Reveal password
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(cred)}>
                            <IconPencil className="size-4" />
                            Edit credential
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setParams({ delete: cred._id })}
                          >
                            <IconTrash className="size-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="p-2.5 rounded-md border border-border bg-muted/40 flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-muted-foreground truncate">
                        {isRevealed ? revealedMap[cred._id] : "•••• •••• •••• ••••"}
                      </span>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleToggleReveal(cred._id)}
                        disabled={isRevealingThis}
                        className="gap-1 text-muted-foreground hover:text-foreground"
                      >
                        {isRevealingThis ? (
                          <IconLoader2 className="size-3.5 animate-spin" />
                        ) : isRevealed ? (
                          <>
                            <IconEyeOff className="size-3.5" />
                            Hide
                          </>
                        ) : (
                          <>
                            <IconEye className="size-3.5" />
                            Reveal
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground font-mono">
                    Added {cred.createdAt ? new Date(cred.createdAt).toLocaleDateString() : "—"}
                  </p>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Credential Dialog */}
      <Dialog
        open={formDialogOpen}
        onOpenChange={(open) => {
          if (!open) closeFormDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingCredential ? "Edit App Credential" : "Add App Credential"}
            </DialogTitle>
            <DialogDescription>
              {editingCredential
                ? "Update the credential name, sender email, or supply a new 16-character Google App Password."
                : "Enter your Google App Name, sender email address, and 16-character Google App Password."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cred-appName">App Name</Label>
              <Input
                id="cred-appName"
                placeholder="e.g. Production Auth Mailer"
                value={formData.appName}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, appName: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cred-email">Sender Email</Label>
              <Input
                id="cred-email"
                type="email"
                placeholder="mailer@company.com"
                value={formData.appUserEmail}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, appUserEmail: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cred-password">
                {editingCredential ? "New App Password (optional)" : "Google App Password"}
              </Label>
              <Input
                id="cred-password"
                type="password"
                placeholder="abcd efgh ijkl mnop"
                value={formData.appPassword}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, appPassword: e.target.value }))
                }
                required={!editingCredential}
              />
              <p className="text-[11px] text-muted-foreground font-mono">
                Format: 4 groups of 4 lowercase letters separated by spaces.
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeFormDialog}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="gap-1.5">
                {isSubmitting && <IconLoader2 className="size-4 animate-spin" />}
                {editingCredential ? "Save changes" : "Create credential"}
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
        onConfirm={async () => {
          await handleConfirmDelete();
          setParams({ delete: null }, { replace: true });
        }}
        loading={deleteMutation.isPending}
        title="Delete App Credential"
        description={`Deleting "${deleteTarget?.appName}" (${deleteTarget?.appUserEmail}) will permanently remove it and any API keys bound to it.`}
        confirmPhrase={
          deleteTarget
            ? `yes i want to delete "${deleteTarget.appName}" app credentials`
            : ""
        }
        confirmLabel="Delete credential"
      />
    </main>
  );
}
