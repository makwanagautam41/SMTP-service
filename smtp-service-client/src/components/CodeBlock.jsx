import React, { useState, useEffect, useRef } from "react";
import { Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import gsap from "gsap";
import { Button } from "@/components/ui/button";

const CodeBlock = ({ code = "", language = "", id }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { copiedCode, setCopiedCode } = useTheme();
  const codeRef = useRef(null);
  const containerRef = useRef(null);

  const copyToClipboard = async (text, id) => {
    try {
      if (!navigator?.clipboard) throw new Error("Clipboard API not supported");
      await navigator.clipboard.writeText(text ?? "");
      setCopiedCode(id);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch (err) {
      alert("Failed to copy: " + (err?.message || err));
    }
  };

  const COLLAPSED_HEIGHT = 200; // Height in pixels when collapsed

  const safeCode = typeof code === "string" ? code : String(code ?? "");
  const shouldShowToggle = safeCode.split("\n").length > 8;

  useEffect(() => {
    if (!codeRef.current || !containerRef.current) return;

    const fullHeight = codeRef.current.scrollHeight;
    gsap.to(containerRef.current, {
      height: isExpanded ? fullHeight : Math.min(COLLAPSED_HEIGHT, fullHeight),
      duration: 0.4,
      ease: "power2.inOut",
    });
  }, [isExpanded, safeCode]);

  return (
    <div className="relative group rounded-lg border border-border bg-muted/60 overflow-hidden my-3">
      <div className="absolute top-2.5 right-2.5 flex gap-2 items-center z-10">
        {language && (
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground px-1.5 py-0.5 rounded border border-border/50 bg-background/80">
            {language}
          </span>
        )}
        <Button
          variant="outline"
          size="icon"
          onClick={() => copyToClipboard(safeCode, id)}
          className="h-7 w-7 rounded bg-background/80 border-border text-muted-foreground hover:text-foreground"
          title="Copy code"
        >
          {copiedCode === id ? (
            <Check size={13} className="text-emerald-500" />
          ) : (
            <Copy size={13} />
          )}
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
          <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-muted to-transparent pointer-events-none" />
        )}
      </div>

      {shouldShowToggle && (
        <div className="border-t border-border px-4 py-2 bg-muted/40">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 font-mono cursor-pointer"
          >
            {isExpanded ? (
              <>
                <ChevronUp size={14} />
                Collapse code
              </>
            ) : (
              <>
                <ChevronDown size={14} />
                Expand code
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};

export default CodeBlock;
