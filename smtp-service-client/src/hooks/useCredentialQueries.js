import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { credentialEndpoints } from "@/lib/endpoints";
import { CACHE_TIMES } from "@/lib/query-client";
import { queryKeys } from "@/lib/query-keys";
import { useAuthStore } from "@/stores/useAuthStore";

export function useCredentialsQuery(enabled = true) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: queryKeys.credentials.list(),
    queryFn: async () => {
      const res = await credentialEndpoints.list();
      if (Array.isArray(res?.credentials)) return res.credentials;
      if (Array.isArray(res)) return res;
      if (res && res._id) return [res];
      return [];
    },
    enabled: Boolean(user && enabled),
    staleTime: CACHE_TIMES.RESOURCE.staleTime,
    gcTime: CACHE_TIMES.RESOURCE.gcTime,
  });
}

export function useCreateCredentialMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => credentialEndpoints.create(payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: queryKeys.credentials.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success(res?.message || "App credential created");
    },
  });
}

export function useUpdateCredentialMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => credentialEndpoints.update(id, payload),
    onSuccess: (res, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.credentials.all });
      qc.removeQueries({ queryKey: queryKeys.credentials.decrypted(id) });
      qc.invalidateQueries({ queryKey: queryKeys.apiKeys.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success(res?.message || "App credential updated");
    },
  });
}

export function useDeleteCredentialMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => credentialEndpoints.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.credentials.list() });
      const previous = qc.getQueryData(queryKeys.credentials.list());
      qc.setQueryData(queryKeys.credentials.list(), (old = []) =>
        old.filter((c) => c._id !== id)
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(queryKeys.credentials.list(), ctx.previous);
      }
    },
    onSuccess: (res) => {
      toast.success(res?.message || "App credential deleted");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.credentials.all });
      qc.invalidateQueries({ queryKey: queryKeys.apiKeys.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useDecryptCredentialMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id) => {
      const cached = qc.getQueryData(queryKeys.credentials.decrypted(id));
      if (cached) return cached;
      const res = await credentialEndpoints.decrypt(id);
      qc.setQueryData(queryKeys.credentials.decrypted(id), res);
      return res;
    },
  });
}
