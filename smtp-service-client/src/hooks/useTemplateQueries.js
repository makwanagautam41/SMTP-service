import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { templateEndpoints } from "@/lib/endpoints";
import { CACHE_TIMES } from "@/lib/query-client";
import { queryKeys } from "@/lib/query-keys";
import { useAuthStore } from "@/stores/useAuthStore";

export function usePublicTemplatesQuery(params = { page: 1, limit: 9, search: "", type: "" }, enabled = true) {
  return useQuery({
    queryKey: queryKeys.templates.public(params),
    queryFn: () => templateEndpoints.listPublic(params),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: CACHE_TIMES.TEMPLATES.staleTime,
    gcTime: CACHE_TIMES.TEMPLATES.gcTime,
  });
}

export function useMyTemplatesQuery(params = { page: 1, limit: 9, search: "", type: "" }, enabled = true) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: queryKeys.templates.my(params),
    queryFn: () => templateEndpoints.listMy(params),
    enabled: Boolean(user && enabled),
    placeholderData: keepPreviousData,
    staleTime: CACHE_TIMES.TEMPLATES.staleTime,
    gcTime: CACHE_TIMES.TEMPLATES.gcTime,
  });
}

export function useCreateTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => templateEndpoints.create(payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: queryKeys.templates.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success(res?.message || "Template created");
    },
  });
}

export function useUpdateTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => templateEndpoints.update(id, payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: queryKeys.templates.all });
      toast.success(res?.message || "Template updated");
    },
  });
}

export function useDeleteTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => templateEndpoints.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.templates.all });
      const snapshot = qc.getQueriesData({ queryKey: queryKeys.templates.all });
      qc.setQueriesData({ queryKey: queryKeys.templates.all }, (old) => {
        if (!old?.templates) return old;
        return {
          ...old,
          templates: old.templates.filter((t) => t._id !== id),
        };
      });
      return { snapshot };
    },
    onError: (_err, _id, ctx) => {
      ctx?.snapshot?.forEach(([key, data]) => {
        qc.setQueryData(key, data);
      });
    },
    onSuccess: (res) => {
      toast.success(res?.message || "Template deleted");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.templates.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useSaveTemplateCopyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (template) => templateEndpoints.saveCopy(template._id),
    onMutate: async (template) => {
      await qc.cancelQueries({ queryKey: queryKeys.templates.all });
      const snapshot = qc.getQueriesData({ queryKey: queryKeys.templates.all });
      qc.setQueriesData({ queryKey: [queryKeys.templates.all[0], "public"] }, (old) => {
        if (!old?.templates) return old;
        return {
          ...old,
          templates: old.templates.map((t) =>
            t._id === template._id ? { ...t, isSavedByMe: true } : t
          ),
        };
      });
      return { snapshot };
    },
    onError: (_err, _template, ctx) => {
      ctx?.snapshot?.forEach(([key, data]) => {
        qc.setQueryData(key, data);
      });
    },
    onSuccess: (res) => {
      toast.success(res?.message || "Saved to My Templates");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.templates.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useTemplateVariablesQuery(templateId) {
  return useQuery({
    queryKey: queryKeys.templates.variables(templateId),
    queryFn: ({ signal }) => templateEndpoints.getVariables(templateId, signal),
    enabled: Boolean(templateId),
    staleTime: CACHE_TIMES.TEMPLATES.staleTime,
    retry: false,
  });
}

export function usePrefetchTemplates() {
  const qc = useQueryClient();
  return () => {
    const params = { page: 1, limit: 9, search: "", type: "" };
    qc.prefetchQuery({
      queryKey: queryKeys.templates.public(params),
      queryFn: () => templateEndpoints.listPublic(params),
      staleTime: CACHE_TIMES.TEMPLATES.staleTime,
    });
  };
}
