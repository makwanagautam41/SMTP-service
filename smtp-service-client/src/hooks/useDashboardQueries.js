import { useEffect } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { dashboardEndpoints } from "@/lib/endpoints";
import { CACHE_TIMES } from "@/lib/query-client";
import { queryKeys } from "@/lib/query-keys";
import { useAuthStore } from "@/stores/useAuthStore";
import { useDashboardPrefsStore } from "@/stores/useDashboardPrefsStore";

export function useDashboardQuery(
  params = { page: 1, limit: 10, status: "all", range: "30d", search: "", apiKeyId: "all" }
) {
  const user = useAuthStore((s) => s.user);
  const syncPreferences = useDashboardPrefsStore((s) => s.syncPreferences);

  const query = useQuery({
    queryKey: queryKeys.dashboard.stats(params),
    queryFn: () => dashboardEndpoints.getStats(params),
    enabled: Boolean(user),
    placeholderData: keepPreviousData,
    staleTime: CACHE_TIMES.DASHBOARD.staleTime,
    gcTime: CACHE_TIMES.DASHBOARD.gcTime,
  });

  useEffect(() => {
    if (query.data?.preferences) {
      syncPreferences(query.data.preferences);
    }
  }, [query.data?.preferences, syncPreferences]);

  return query;
}

export function useUpdateDashboardPrefsMutation() {
  const qc = useQueryClient();
  const setPreferences = useDashboardPrefsStore((s) => s.setPreferences);

  return useMutation({
    mutationFn: (payload) => dashboardEndpoints.updatePreferences(payload),
    onMutate: async (payload) => {
      await qc.cancelQueries({ queryKey: queryKeys.dashboard.all });
      const prevStats = qc.getQueriesData({ queryKey: queryKeys.dashboard.all });
      setPreferences(payload);
      qc.setQueriesData({ queryKey: queryKeys.dashboard.all }, (old) => {
        if (!old || typeof old !== "object") return old;
        if ("preferences" in old) {
          return { ...old, preferences: { ...old.preferences, ...payload } };
        }
        return old;
      });
      return { prevStats };
    },
    onError: (_err, _payload, ctx) => {
      ctx?.prevStats?.forEach(([key, data]) => {
        qc.setQueryData(key, data);
      });
    },
    onSuccess: (res) => {
      if (res?.preferences) setPreferences(res.preferences);
      toast.success("Dashboard layout saved");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.preferences() });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function usePrefetchDashboard() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  return () => {
    if (!user) return;
    const params = { page: 1, limit: 10, status: "all", range: "30d", search: "" };
    qc.prefetchQuery({
      queryKey: queryKeys.dashboard.stats(params),
      queryFn: () => dashboardEndpoints.getStats(params),
      staleTime: CACHE_TIMES.DASHBOARD.staleTime,
    });
  };
}
