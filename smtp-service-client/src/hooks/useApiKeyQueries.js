import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiKeyEndpoints } from "@/lib/endpoints";
import { CACHE_TIMES } from "@/lib/query-client";
import { queryKeys } from "@/lib/query-keys";
import { useAuthStore } from "@/stores/useAuthStore";

export function useApiKeysQuery(enabled = true) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: queryKeys.apiKeys.list(),
    queryFn: async () => {
      const res = await apiKeyEndpoints.list();
      return Array.isArray(res) ? res : Array.isArray(res?.apiKeys) ? res.apiKeys : [];
    },
    enabled: Boolean(user && enabled),
    staleTime: CACHE_TIMES.RESOURCE.staleTime,
    gcTime: CACHE_TIMES.RESOURCE.gcTime,
  });
}

export function useCreateApiKeyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => apiKeyEndpoints.create(payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: queryKeys.apiKeys.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success(res?.message || "API key created");
    },
  });
}

export function useUpdateApiKeyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => apiKeyEndpoints.update(id, payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: queryKeys.apiKeys.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success(res?.message || "API key updated");
    },
  });
}

export function useToggleApiKeyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => apiKeyEndpoints.toggle(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.apiKeys.list() });
      const previous = qc.getQueryData(queryKeys.apiKeys.list());
      qc.setQueryData(queryKeys.apiKeys.list(), (old = []) =>
        old.map((k) => (k._id === id ? { ...k, active: !k.active } : k))
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(queryKeys.apiKeys.list(), ctx.previous);
      }
    },
    onSuccess: (res) => {
      toast.success(res?.message || "API key updated");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.apiKeys.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useDeleteApiKeyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => apiKeyEndpoints.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.apiKeys.list() });
      const previous = qc.getQueryData(queryKeys.apiKeys.list());
      qc.setQueryData(queryKeys.apiKeys.list(), (old = []) =>
        old.filter((k) => k._id !== id)
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(queryKeys.apiKeys.list(), ctx.previous);
      }
    },
    onSuccess: (res) => {
      toast.success(res?.message || "API key deleted");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.apiKeys.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
