import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Search, X, FileText, Hash } from "lucide-react";

const DocumentationSearch = ({ isOpen, onClose, sections }) => {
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

  const calculateRelevance = (titleMatch, descMatch, contentCount) => {
    let score = 0;
    if (titleMatch) score += 10;
    if (descMatch) score += 5;
    score += contentCount * 2;
    return score;
  };

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) {
      return sections.map((section) => ({
        ...section,
        type: "section",
        matches: [],
      }));
    }

    const query = searchQuery.toLowerCase();
    const results = [];

    sections.forEach((section) => {
      const titleMatch = section.title.toLowerCase().includes(query);
      const descriptionMatch = section.description
        ?.toLowerCase()
        .includes(query);
      const contentMatches = [];

      if (section.content) {
        section.content.forEach((item) => {
          const itemText = item.toLowerCase();
          if (itemText.includes(query)) {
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
              isSubsection: true,
              preview: sub.content
                ? getSearchPreview(sub.content, query)
                : sub.title,
            });
          }
        });
      }

      if (titleMatch || descriptionMatch || contentMatches.length > 0) {
        results.push({
          ...section,
          titleMatch,
          descriptionMatch,
          contentMatches,
          relevance: calculateRelevance(
            titleMatch,
            descriptionMatch,
            contentMatches.length
          ),
        });
      }
    });

    return results.sort((a, b) => b.relevance - a.relevance);
  }, [searchQuery, sections]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < searchResults.length - 1 ? prev + 1 : prev
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (searchResults[selectedIndex]) {
          handleResultClick(searchResults[selectedIndex]);
        }
      } else if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, selectedIndex, searchResults]);

  useEffect(() => setSelectedIndex(0), [searchQuery]);

  const handleResultClick = (result) => {
    const element = document.getElementById(result.id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      onClose();
      setSearchQuery("");
    }
  };

  const highlightText = (text, query) => {
    if (!query.trim()) return text;

    const parts = text.split(new RegExp(`(${query})`, "gi"));
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <mark
          key={i}
          className="bg-primary text-primary-foreground px-1 rounded font-medium"
        >
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center md:pt-[10vh] pt-0 h-full bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-card border border-border shadow-2xl overflow-hidden md:h-auto h-full md:rounded-lg rounded-none md:my-0 my-0 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Search size={18} className="text-muted-foreground" />
          <input
            type="text"
            placeholder="Search documentation..."
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 outline-none text-sm bg-transparent text-foreground placeholder:text-muted-foreground"
          />
          {searchQuery ? (
            <button
              onClick={() => setSearchQuery("")}
              className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          ) : (
            <button
              onClick={onClose}
              className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Results */}
        <div className="lg:max-h-[60vh] md:max-h-[70vh] h-full overflow-y-auto flex-1">
          {searchResults.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center justify-center h-full text-muted-foreground">
              <Search size={36} className="mb-3 opacity-30" />
              <p className="text-sm">No results found for "{searchQuery}"</p>
            </div>
          ) : (
            <div className="p-2 lg:mb-0 mb-10">
              {!searchQuery.trim() && (
                <div className="px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  All Sections
                </div>
              )}

              {searchResults.map((result, index) => (
                <button
                  key={result.id}
                  onClick={() => handleResultClick(result)}
                  className={`w-full text-left p-3 rounded-lg mb-1 transition-colors cursor-pointer ${
                    selectedIndex === index
                      ? "bg-muted text-foreground"
                      : "hover:bg-muted/50 text-foreground"
                  }`}
                  onMouseEnter={() => setSelectedIndex(index)}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-1 p-1.5 rounded bg-muted border border-border text-foreground">
                      {result.icon ? <result.icon /> : <FileText size={15} />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm mb-1 text-foreground">
                        {highlightText(result.title, searchQuery)}
                      </div>

                      {result.description && (
                        <div className="text-xs text-muted-foreground mb-2">
                          {highlightText(
                            result.description.substring(0, 100),
                            searchQuery
                          )}
                          {result.description.length > 100 && "..."}
                        </div>
                      )}

                      {searchQuery.trim() &&
                        result.contentMatches.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {result.contentMatches
                              .slice(0, 2)
                              .map((match, i) => (
                                <div
                                  key={i}
                                  className="text-xs flex items-start gap-2 p-2 rounded bg-muted/60 text-muted-foreground border border-border/50"
                                >
                                  <Hash
                                    size={12}
                                    className="mt-0.5 flex-shrink-0"
                                  />
                                  <span className="line-clamp-2">
                                    {highlightText(match.preview, searchQuery)}
                                  </span>
                                </div>
                              ))}
                            {result.contentMatches.length > 2 && (
                              <div className="text-[11px] font-mono text-link px-2">
                                +{result.contentMatches.length - 2} more matches
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 text-xs border-t border-border bg-muted/40 text-muted-foreground">
          <div className="hidden md:flex items-center gap-4">
            <span className="flex items-center gap-1 font-mono">
              <kbd className="px-1.5 py-0.5 rounded border border-border bg-background">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1 font-mono">
              <kbd className="px-1.5 py-0.5 rounded border border-border bg-background">
                ↵
              </kbd>
              Select
            </span>
          </div>
          <span className="flex items-center gap-1 font-mono">
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-background">
              ESC
            </kbd>
            Close
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DocumentationSearch;
