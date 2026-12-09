import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Reliable scroll-spy hook with sticky header offset and click-lock protection
 * so programmatic smooth scrolling does not flicker or land on the wrong section.
 */
export function useScrollSpy(sectionIds = [], { offset = 96 } = {}) {
  const [activeId, setActiveId] = useState(sectionIds[0] || "");
  const isClickScrollingRef = useRef(false);
  const lockTimerRef = useRef(null);

  const idsKey = sectionIds.join(",");

  useEffect(() => {
    if (!sectionIds.length) return;

    const resolveActiveSection = () => {
      if (isClickScrollingRef.current) return;

      const scrollTop = window.scrollY;
      const viewportBottom = scrollTop + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;

      // If near the very bottom of the page, highlight the last visible section
      if (docHeight - viewportBottom <= 24) {
        for (let i = sectionIds.length - 1; i >= 0; i--) {
          if (document.getElementById(sectionIds[i])) {
            setActiveId(sectionIds[i]);
            return;
          }
        }
      }

      const targetLine = scrollTop + offset + 24;
      let current = sectionIds[0];

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + scrollTop;
        if (top <= targetLine) {
          current = id;
        } else {
          break;
        }
      }

      setActiveId(current);
    };

    let rafId = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        resolveActiveSection();
      });
    };

    resolveActiveSection();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    };
  }, [idsKey, offset, sectionIds]);

  const scrollToSection = useCallback(
    (id) => {
      const el = document.getElementById(id);
      if (!el) return;

      setActiveId(id);
      isClickScrollingRef.current = true;
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);

      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
      window.scrollTo({ top, behavior: "smooth" });

      lockTimerRef.current = setTimeout(() => {
        isClickScrollingRef.current = false;
      }, 650);
    },
    [offset]
  );

  return { activeId, setActiveId, scrollToSection };
}
