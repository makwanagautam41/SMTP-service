import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authEndpoints } from "@/lib/endpoints";
import { CACHE_TIMES } from "@/lib/query-client";
import { queryKeys } from "@/lib/query-keys";
import { useAuthStore } from "@/stores/useAuthStore";

export function useSessionQuery() {
  const setUser = useAuthStore((s) => s.setUser);
  const clearUser = useAuthStore((s) => s.clearUser);

  const query = useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: authEndpoints.getMe,
    staleTime: CACHE_TIMES.SESSION.staleTime,
    gcTime: CACHE_TIMES.SESSION.gcTime,
    retry: false,
  });

  useEffect(() => {
    if (query.isSuccess) {
      setUser(query.data);
    } else if (query.isError) {
      clearUser();
    }
  }, [query.isSuccess, query.isError, query.data, setUser, clearUser]);

  return query;
}

export function useLoginMutation() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: ({ email, password }) => authEndpoints.login({ email, password }),
    onSuccess: async () => {
      const profile = await qc.fetchQuery({
        queryKey: queryKeys.auth.me(),
        queryFn: authEndpoints.getMe,
      });
      setUser(profile);
      toast.success("Signed in");
    },
  });
}

export function useRegisterMutation() {
  return useMutation({
    mutationFn: ({ name, email, password }) =>
      authEndpoints.register({ name, email, password }),
  });
}

export function useLogoutMutation() {
  const qc = useQueryClient();
  const clearUser = useAuthStore((s) => s.clearUser);

  return useMutation({
    mutationFn: authEndpoints.logout,
    onSuccess: () => {
      clearUser();
      qc.clear();
      toast.success("Signed out");
    },
  });
}

export function useUpdateProfileMutation() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: (payload) => authEndpoints.updateProfile(payload),
    onSuccess: (updatedUser) => {
      qc.setQueryData(queryKeys.auth.me(), updatedUser);
      setUser(updatedUser);
      toast.success("Profile updated");
    },
  });
}

export function useRequestEmailOtpMutation() {
  return useMutation({
    mutationFn: (newEmail) => authEndpoints.requestEmailOtp(newEmail),
    onSuccess: (data) => {
      toast.success(data?.message || "Verification code sent");
    },
  });
}

export function useVerifyEmailOtpMutation() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: (otp) => authEndpoints.verifyEmailOtp(otp),
    onSuccess: (data) => {
      if (data?.user) {
        qc.setQueryData(queryKeys.auth.me(), data.user);
        setUser(data.user);
      } else {
        qc.invalidateQueries({ queryKey: queryKeys.auth.me() });
      }
      toast.success(data?.message || "Email address updated");
    },
  });
}
