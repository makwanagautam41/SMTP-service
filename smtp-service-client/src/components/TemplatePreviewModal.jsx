import React, { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Copy, Check, Braces } from "lucide-react";
import HtmlPreview from "./HtmlPreview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const TemplatePreviewModal = ({ isOpen, template, previewMode, onClose }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") onClose();
    };

    if (isOpen) {
      window.addEventListener("keydown", handleEsc);
      document.body.style.overflow = "hidden";
    }

    return () => {
      window.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  const handleCopyTemplateId = async () => {
    try {
      await navigator.clipboard.writeText(template.templateId);
      setCopied(true);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const extractTemplateVariables = (html) => {
    if (!html) return [];
    const variablePatterns = [
      /\{\{([^}]+)\}\}/g,
      /\$\{([^}]+)\}/g,
      /%([A-Z_][A-Z0-9_]*)%/g,
      /\[([A-Z_][A-Z0-9_]*)\]/g,
    ];
    const variables = new Set();
    variablePatterns.forEach((pattern) => {
      let match;
      while ((match = pattern.exec(html)) !== null) {
        const varName = match[1].trim();
        if (varName) variables.add(varName);
      }
    });
    return Array.from(variables).sort();
  };

  const templateVariables = useMemo(() => {
    return extractTemplateVariables(template?.html);
  }, [template?.html]);

  if (!isOpen || !template) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="relative w-full max-w-2xl rounded-lg border border-border bg-card p-6 shadow-2xl max-h-[85vh] overflow-y-auto text-card-foreground"
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="absolute top-4 right-4 h-8 w-8 rounded-md text-muted-foreground hover:text-foreground"
              aria-label="Close modal"
            >
              <X size={16} />
            </Button>

            {/* Header */}
            <div className="pr-10 mb-4">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {template.subject}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="outline" className="text-[10px] font-mono uppercase">
                  {template.visibility}
                </Badge>
                <span className="text-xs text-muted-foreground">•</span>
                <span className="text-xs text-muted-foreground capitalize font-mono">
                  {template.status}
                </span>
              </div>
            </div>

            {/* Content switch */}
            {previewMode === "template" && (
              <div className="rounded-lg border border-border bg-white overflow-hidden h-[500px]">
                <HtmlPreview html={template.html} scale={1} pointerEvents="auto" />
              </div>
            )}

            {previewMode === "details" && (
              <div className="space-y-4">
                {/* Details box */}
                <div className="p-4 rounded-lg border border-border bg-muted/30 text-xs space-y-3 font-mono">
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                      Template ID
                    </span>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground break-all flex-1">
                        {template.templateId}
                      </p>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={handleCopyTemplateId}
                        className="h-7 w-7 shrink-0"
                        title="Copy template ID"
                      >
                        {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                      </Button>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                      Owner
                    </span>
                    <div className="flex items-center gap-2">
                      {template.owner?.profilePic && (
                        <img
                          src={template.owner.profilePic}
                          alt={template.owner.name}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                      )}
                      <p className="font-medium text-foreground">
                        {template.owner?.name || "Unknown"}
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                      Created
                    </span>
                    <p className="text-muted-foreground">
                      {new Date(template.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Variables box */}
                <div className="p-4 rounded-lg border border-border bg-muted/30 text-xs">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <Braces size={15} />
                      <span>Template Variables</span>
                    </div>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {templateVariables.length}
                    </Badge>
                  </div>

                  {templateVariables.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {templateVariables.map((v, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded border border-border bg-background font-mono text-[11px] text-foreground"
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground py-2">
                      No dynamic variables found in this template.
                    </p>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default TemplatePreviewModal;
