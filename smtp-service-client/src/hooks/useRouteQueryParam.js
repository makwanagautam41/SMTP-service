import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * URL-first state hook wrapping react-router useSearchParams.
 * Passing null, undefined, "", or false deletes the query key cleanly.
 */
export function useRouteQuery() {
  const [searchParams, setSearchParams] = useSearchParams();

  const getParam = useCallback(
    (key, fallback = "") => searchParams.get(key) ?? fallback,
    [searchParams]
  );

  const setParams = useCallback(
    (updates, { replace = false } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([key, value]) => {
            if (value === null || value === undefined || value === "" || value === false) {
              next.delete(key);
            } else {
              next.set(key, String(value));
            }
          });
          return next;
        },
        { replace }
      );
    },
    [setSearchParams]
  );

  return { searchParams, getParam, setParams };
}
