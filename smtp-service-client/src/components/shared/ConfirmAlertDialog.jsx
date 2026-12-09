import React, { useState, useEffect } from "react";
import { IconAlertTriangle, IconLoader2 } from "@tabler/icons-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";

export default function ConfirmAlertDialog({
  open,
  onOpenChange,
  onConfirm,
  title = "Confirm action",
  description = "This action cannot be undone.",
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  variant = "destructive",
  loading = false,
  confirmPhrase = "",
}) {
  const [typedPhrase, setTypedPhrase] = useState("");

  useEffect(() => {
    if (!open) setTypedPhrase("");
  }, [open]);

  const requiresPhrase = Boolean(confirmPhrase);
  const canConfirm =
    !requiresPhrase ||
    typedPhrase.trim().toLowerCase() === confirmPhrase.trim().toLowerCase();

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia>
            <IconAlertTriangle className="size-5 text-destructive" />
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {requiresPhrase && (
          <div className="space-y-2 py-1">
            <p className="rounded-md border border-border bg-muted px-3 py-2 font-mono text-xs text-foreground select-all break-all">
              {confirmPhrase}
            </p>
            <Input
              value={typedPhrase}
              onChange={(e) => setTypedPhrase(e.target.value)}
              placeholder="Type the phrase above to confirm"
              className="font-mono text-xs"
              disabled={loading}
            />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={variant}
            disabled={!canConfirm || loading}
            onClick={(e) => {
              e.preventDefault();
              onConfirm?.();
            }}
          >
            {loading && <IconLoader2 className="size-4 animate-spin" />}
            {loading ? "Processing..." : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
