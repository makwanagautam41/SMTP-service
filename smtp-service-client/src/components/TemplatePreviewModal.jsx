import React, { useState, useMemo } from "react";
import { IconCopy, IconCheck, IconBraces } from "@tabler/icons-react";
import { toast } from "sonner";
import HtmlPreview from "./HtmlPreview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const TemplatePreviewModal = ({ isOpen, template, previewMode, onClose }) => {
  const [copied, setCopied] = useState(false);

  const templateVariables = useMemo(() => {
    const html = template?.html;
    if (!html) return [];
    const pattern = /\{\{\s*([^}]+)\s*\}\}/g;
    const variables = new Set();
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const varName = match[1].trim();
      if (varName) variables.add(varName);
    }
    return Array.from(variables).sort();
  }, [template?.html]);

  const handleCopyTemplateId = async () => {
    if (!template?.templateId) return;
    try {
      await navigator.clipboard.writeText(template.templateId);
      setCopied(true);
      toast.success("Template ID copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy template ID");
    }
  };

  if (!template) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-8">{template.subject}</DialogTitle>
          <DialogDescription className="flex items-center gap-2 pt-1">
            <Badge variant="outline" className="text-[10px] font-mono uppercase">
              {template.visibility}
            </Badge>
            <span className="text-xs text-muted-foreground capitalize font-mono">
              {template.status}
            </span>
          </DialogDescription>
        </DialogHeader>

        {previewMode === "template" && (
          <div className="rounded-lg border border-border bg-white overflow-hidden h-[460px]">
            <HtmlPreview html={template.html} scale={1} pointerEvents="auto" />
          </div>
        )}

        {previewMode === "details" && (
          <div className="space-y-4">
            <div className="p-4 rounded-lg border border-border bg-muted/40 text-xs space-y-3 font-mono">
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
                    size="icon-sm"
                    onClick={handleCopyTemplateId}
                    title="Copy template ID"
                    aria-label="Copy template ID"
                  >
                    {copied ? <IconCheck className="size-3.5" /> : <IconCopy className="size-3.5" />}
                  </Button>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">
                  Owner
                </span>
                <p className="font-medium text-foreground">
                  {template.owner?.name || "Account owner"}
                </p>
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

            <div className="p-4 rounded-lg border border-border bg-muted/40 text-xs">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <IconBraces className="size-4" />
                  <span>Template Variables</span>
                </div>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  {templateVariables.length}
                </Badge>
              </div>

              {templateVariables.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {templateVariables.map((v) => (
                    <span
                      key={v}
                      className="px-2.5 py-1 rounded border border-border bg-background font-mono text-[11px] text-foreground"
                    >
                      {`{{${v}}}`}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground py-1">
                  No dynamic variables found in this template.
                </p>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TemplatePreviewModal;
