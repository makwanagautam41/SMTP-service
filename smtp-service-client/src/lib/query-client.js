import { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const CACHE_TIMES = {
  STATIC: {
    staleTime: 1000 * 60 * 60, // 1 hour (docs, static reference)
    gcTime: 1000 * 60 * 120,
  },
  SESSION: {
    staleTime: 1000 * 60 * 5, // 5 min (user profile/session)
    gcTime: 1000 * 60 * 30,
  },
  RESOURCE: {
    staleTime: 1000 * 60 * 2, // 2 min (credentials, api keys)
    gcTime: 1000 * 60 * 15,
  },
  TEMPLATES: {
    staleTime: 1000 * 60 * 1, // 1 min (templates gallery/mine)
    gcTime: 1000 * 60 * 15,
  },
  DASHBOARD: {
    staleTime: 1000 * 20, // 20s (live metrics/activity)
    gcTime: 1000 * 60 * 5,
  },
};

export function shouldRetryRequest(failureCount, error) {
  const status = error?.status;
  // Never retry client errors (4xx) or cancelled requests
  if (status === 0 || (status >= 400 && status < 500)) {
    return false;
  }
  return failureCount < 2;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryRequest,
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 8000),
        refetchOnWindowFocus: false,
        staleTime: CACHE_TIMES.RESOURCE.staleTime,
        gcTime: CACHE_TIMES.RESOURCE.gcTime,
      },
      mutations: {
        retry: false,
        onError: (error) => {
          if (error?.status !== 401) {
            toast.error(error?.message || "Action failed");
          }
        },
      },
    },
  });
}

export const queryClient = createQueryClient();
