import React, { useState, useEffect, useMemo, useCallback } from "react";
import { IconSearch, IconX, IconFileText, IconHash } from "@tabler/icons-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const DocumentationSearch = ({ isOpen, onClose, sections, onSelectSection }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const getSearchPreview = (text, query) => {
    const index = text.toLowerCase().indexOf(query.toLowerCase());
    if (index === -1) return text.substring(0, 100);
    const start = Math.max(0, index - 40);
    const end = Math.min(text.length, index + query.length + 60);
    let preview = text.substring(start, end);
    if (start > 0) preview = "..." + preview;
    if (end < text.length) preview = preview + "...";
    return preview;
  };

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) {
      return sections.map((section) => ({
        ...section,
        matches: [],
      }));
    }

    const query = searchQuery.toLowerCase();
    const results = [];

    sections.forEach((section) => {
      const titleMatch = section.title.toLowerCase().includes(query);
      const descriptionMatch = section.description?.toLowerCase().includes(query);
      const contentMatches = [];

      if (section.content) {
        section.content.forEach((item) => {
          if (item.toLowerCase().includes(query)) {
            contentMatches.push({
              text: item,
              preview: getSearchPreview(item, query),
            });
          }
        });
      }

      if (section.subsections) {
        section.subsections.forEach((sub) => {
          const subTitleMatch = sub.title.toLowerCase().includes(query);
          const subContentMatch = sub.content?.toLowerCase().includes(query);
          if (subTitleMatch || subContentMatch) {
            contentMatches.push({
              text: sub.title,
              preview: sub.content ? getSearchPreview(sub.content, query) : sub.title,
            });
          }
        });
      }

      if (titleMatch || descriptionMatch || contentMatches.length > 0) {
        results.push({
          ...section,
          contentMatches,
          relevance:
            (titleMatch ? 10 : 0) + (descriptionMatch ? 5 : 0) + contentMatches.length * 2,
        });
      }
    });

    return results.sort((a, b) => b.relevance - a.relevance);
  }, [searchQuery, sections]);

  const handleResultClick = useCallback(
    (result) => {
      if (onSelectSection) {
        onSelectSection(result.id);
      } else {
        const element = document.getElementById(result.id);
        if (element) {
          const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - 88);
          window.scrollTo({ top, behavior: "smooth" });
        }
        onClose();
      }
      setSearchQuery("");
    },
    [onClose, onSelectSection]
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < searchResults.length - 1 ? prev + 1 : prev));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
      } else if (e.key === "Enter" && searchResults[selectedIndex]) {
        e.preventDefault();
        handleResultClick(searchResults[selectedIndex]);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, selectedIndex, searchResults, handleResultClick]);

  useEffect(() => setSelectedIndex(0), [searchQuery]);

  const highlightText = (text, query) => {
    if (!query.trim()) return text;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = text.split(new RegExp(`(${escaped})`, "gi"));
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <mark key={i} className="bg-primary text-primary-foreground px-1 rounded font-medium">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="p-0 sm:max-w-2xl overflow-hidden gap-0">
        <DialogTitle className="sr-only">Search Documentation</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <IconSearch className="size-4 text-muted-foreground shrink-0" />
          <Input
            type="text"
            placeholder="Search documentation..."
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="border-0 bg-transparent shadow-none focus-visible:ring-0 px-0"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => (searchQuery ? setSearchQuery("") : onClose())}
            aria-label="Clear or close search"
          >
            <IconX className="size-4" />
          </Button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {searchResults.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <IconSearch className="size-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No results found for &ldquo;{searchQuery}&rdquo;</p>
            </div>
          ) : (
            <div>
              {!searchQuery.trim() && (
                <p className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Sections
                </p>
              )}

              {searchResults.map((result, index) => {
                const SectionIcon = result.icon || IconFileText;
                return (
                  <button
                    key={result.id}
                    type="button"
                    onClick={() => handleResultClick(result)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`w-full text-left p-3 rounded-lg mb-1 transition-colors cursor-pointer ${
                      selectedIndex === index
                        ? "bg-muted text-foreground"
                        : "hover:bg-muted/50 text-foreground"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 p-1.5 rounded-md bg-muted border border-border text-foreground shrink-0">
                        <SectionIcon className="size-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm text-foreground">
                          {highlightText(result.title, searchQuery)}
                        </div>
                        {result.description && (
                          <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                            {highlightText(result.description, searchQuery)}
                          </div>
                        )}
                        {searchQuery.trim() && result.contentMatches?.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {result.contentMatches.slice(0, 2).map((match, i) => (
                              <div
                                key={i}
                                className="text-xs flex items-start gap-1.5 p-2 rounded bg-background text-muted-foreground border border-border"
                              >
                                <IconHash className="size-3.5 mt-0.5 shrink-0" />
                                <span className="line-clamp-2">
                                  {highlightText(match.preview, searchQuery)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 text-[11px] font-mono border-t border-border bg-muted/40 text-muted-foreground">
          <div className="hidden sm:flex items-center gap-4">
            <span>↑↓ Navigate</span>
            <span>Enter Select</span>
          </div>
          <span>ESC Close</span>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DocumentationSearch;
