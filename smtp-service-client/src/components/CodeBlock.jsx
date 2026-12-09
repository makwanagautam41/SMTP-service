import React, { useState, useEffect, useRef } from "react";
import { IconCopy, IconCheck, IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import gsap from "gsap";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const CodeBlock = ({ code = "", language = "" }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const codeRef = useRef(null);
  const containerRef = useRef(null);

  const copyToClipboard = async (text) => {
    try {
      if (!navigator?.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text ?? "");
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error(err?.message || "Failed to copy");
    }
  };

  const COLLAPSED_HEIGHT = 200;
  const safeCode = typeof code === "string" ? code : String(code ?? "");
  const shouldShowToggle = safeCode.split("\n").length > 8;

  useEffect(() => {
    if (!codeRef.current || !containerRef.current || !shouldShowToggle) return;
    const fullHeight = codeRef.current.scrollHeight;
    gsap.to(containerRef.current, {
      height: isExpanded ? fullHeight : Math.min(COLLAPSED_HEIGHT, fullHeight),
      duration: 0.3,
      ease: "power2.out",
    });
  }, [isExpanded, safeCode, shouldShowToggle]);

  return (
    <div className="relative group rounded-lg border border-border bg-muted/50 overflow-hidden my-3">
      <div className="absolute top-2.5 right-2.5 flex gap-2 items-center z-10">
        {language && (
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground px-1.5 py-0.5 rounded border border-border bg-background/90">
            {language}
          </span>
        )}
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => copyToClipboard(safeCode)}
          className="bg-background/90"
          title="Copy code"
          aria-label="Copy code"
        >
          {copied ? <IconCheck className="size-3.5" /> : <IconCopy className="size-3.5" />}
        </Button>
      </div>

      <div
        ref={containerRef}
        className="relative overflow-hidden"
        style={{ height: shouldShowToggle ? COLLAPSED_HEIGHT : "auto" }}
      >
        <pre
          ref={codeRef}
          className="p-4 overflow-x-auto font-mono text-xs text-foreground leading-relaxed selection:bg-primary selection:text-primary-foreground"
        >
          <code>{safeCode}</code>
        </pre>

        {shouldShowToggle && !isExpanded && (
          <div className="absolute bottom-0 left-0 right-0 h-14 bg-gradient-to-t from-muted to-transparent pointer-events-none" />
        )}
      </div>

      {shouldShowToggle && (
        <div className="border-t border-border px-4 py-2 bg-muted/30">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-muted-foreground hover:text-foreground font-mono px-1"
          >
            {isExpanded ? (
              <>
                <IconChevronUp className="size-3.5" />
                Collapse code
              </>
            ) : (
              <>
                <IconChevronDown className="size-3.5" />
                Expand code
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
};

export default CodeBlock;
