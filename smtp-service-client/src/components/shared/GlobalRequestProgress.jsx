import React, { useEffect, useRef, useState } from "react";
import { subscribeToRequestProgress } from "@/lib/api-client";

export default function GlobalRequestProgress() {
  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(
    () => {
      const unsubscribe = subscribeToRequestProgress((count) =>
        setActive(count > 0),
      );
      return () => {
        unsubscribe();
      };
    },
    [],
  );

  useEffect(() => {
    if (!active) {
      if (progressRef.current === 0) return undefined;
      setProgress(100);
      const timeout = setTimeout(() => setProgress(0), 180);
      return () => clearTimeout(timeout);
    }

    setProgress((current) => (current >= 100 ? 12 : Math.max(current, 12)));
    const interval = setInterval(() => {
      setProgress((current) =>
        Math.min(current + Math.max((90 - current) * 0.08, 1), 90),
      );
    }, 120);
    return () => clearInterval(interval);
  }, [active]);

  if (progress === 0) return null;

  return (
    <div
      className="fixed inset-x-0 top-0 z-[100] h-0.5"
      role="progressbar"
      aria-label="Network requests in progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
    >
      <div
        className="h-full bg-link transition-[width] duration-150 ease-out"
        style={{ width: `${progress}%` }}
      />
      <span className="sr-only" aria-live="polite">
        {active ? "Loading" : "Loading complete"}
      </span>
    </div>
  );
}
