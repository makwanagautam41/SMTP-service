import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AlertTriangle, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ConfirmDeleteModal = ({
  appName,
  onConfirm,
  onCancel,
  onClose,
  isOpen,
  deleting,
  loading,
  title = "Delete Credentials?",
  message,
}) => {
  const [confirmationText, setConfirmationText] = useState("");
  const isBusy = deleting || loading;
  const handleDismiss = onCancel || onClose;

  const requiresTyping = !!appName;
  const confirmationPhrase = appName ? `yes i want to delete "${appName}" app credentials` : "";
  const isConfirmed = !requiresTyping || confirmationText.trim().toLowerCase() === confirmationPhrase.toLowerCase();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleDismiss}
        >
          <motion.div
            className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-2xl relative text-card-foreground"
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDismiss}
              className="absolute top-3 right-3 h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <X size={16} />
            </Button>

            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-500 mb-1">
                <AlertTriangle size={20} />
              </div>
              <h2 className="text-lg font-semibold text-foreground tracking-tight">
                {title}
              </h2>

              <p className="text-xs text-muted-foreground leading-relaxed">
                {message || "Please type the confirmation phrase below to permanently delete these credentials:"}
              </p>

              {requiresTyping && (
                <>
                  <p className="text-xs font-mono font-medium p-2.5 rounded border border-destructive/30 bg-destructive/10 text-destructive break-all select-all">
                    {confirmationPhrase}
                  </p>

                  <Input
                    type="text"
                    placeholder="Type the exact sentence above"
                    value={confirmationText}
                    onChange={(e) => setConfirmationText(e.target.value)}
                    className="w-full text-center text-xs font-mono"
                  />
                </>
              )}

              <div className="flex gap-2.5 mt-3 w-full">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDismiss}
                  className="flex-1"
                >
                  Cancel
                </Button>

                <Button
                  type="button"
                  variant="destructive"
                  onClick={onConfirm}
                  disabled={!isConfirmed || isBusy}
                  className="flex-1 gap-1.5"
                >
                  {isBusy && <Loader2 size={14} className="animate-spin" />}
                  {isBusy ? "Deleting…" : "Confirm delete"}
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ConfirmDeleteModal;
