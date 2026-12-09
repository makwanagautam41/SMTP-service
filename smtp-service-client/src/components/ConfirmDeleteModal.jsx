import React from "react";
import ConfirmAlertDialog from "@/components/shared/ConfirmAlertDialog";

export default function ConfirmDeleteModal({
  appName,
  onConfirm,
  onCancel,
  onClose,
  isOpen,
  deleting,
  loading,
  title = "Delete Credentials",
  message,
}) {
  const handleDismiss = onCancel || onClose;
  const confirmationPhrase = appName
    ? `yes i want to delete "${appName}" app credentials`
    : "";

  return (
    <ConfirmAlertDialog
      open={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open) handleDismiss?.();
      }}
      onConfirm={onConfirm}
      title={title}
      description={
        message ||
        "Are you sure you want to delete this item? This action cannot be undone."
      }
      confirmPhrase={confirmationPhrase}
      confirmLabel="Delete"
      loading={Boolean(deleting || loading)}
    />
  );
}
