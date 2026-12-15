import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { consoleEndpoints } from "@/lib/endpoints";
import { queryKeys } from "@/lib/query-keys";
import {
  clearConsoleToken,
  getConsoleToken,
  setConsoleToken,
} from "@/lib/api-client";

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

export function useConsoleSessionQuery() {
  return useQuery({
    queryKey: queryKeys.console.session(),
    queryFn: consoleEndpoints.session,
    enabled: Boolean(getConsoleToken()),
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useConsoleRequestOtpMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => consoleEndpoints.requestOtp(payload),
    onSuccess: (data) => {
      if (!data?.token) return;
      setConsoleToken(data.token);
      qc.setQueryData(queryKeys.console.session(), data);
      toast.success("Trusted browser verified");
    },
  });
}

export function useConsoleVerifyOtpMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => consoleEndpoints.verifyOtp(payload),
    onSuccess: (data) => {
      if (data?.token) setConsoleToken(data.token);
      qc.setQueryData(queryKeys.console.session(), data);
      toast.success("Administrative console unlocked");
    },
  });
}

export function useConsoleHeartbeat() {
  const qc = useQueryClient();
  const heartbeatErrorReported = useRef(false);
  const mutation = useMutation({
    mutationFn: consoleEndpoints.heartbeat,
    onSuccess: (data) => {
      qc.setQueryData(queryKeys.console.session(), (current) =>
        current
          ? {
              ...current,
              expiresAt: data.expiresAt,
              absoluteExpiresAt: data.absoluteExpiresAt,
            }
          : current,
      );
      heartbeatErrorReported.current = false;
    },
    onError: (error) => {
      if (error?.status === 401 || error?.status === 403) {
        clearConsoleToken();
        qc.setQueryData(queryKeys.console.session(), null);
        return;
      }
      if (!heartbeatErrorReported.current) {
        toast.error(
          "Unable to refresh the console session. It will retry while you are active.",
        );
        heartbeatErrorReported.current = true;
      }
    },
  });
  const mutationRef = useRef(mutation);
  mutationRef.current = mutation;

  useEffect(() => {
    const activeWindowMs = 25 * 1000;
    const lastActivity = { current: Date.now() };
    const markActivity = () => {
      lastActivity.current = Date.now();
    };
    const heartbeat = () => {
      const recentlyActive = Date.now() - lastActivity.current <= activeWindowMs;
      if (
        document.visibilityState === "visible" &&
        recentlyActive &&
        getConsoleToken() &&
        !mutationRef.current.isPending
      ) {
        mutationRef.current.mutate();
      }
    };
    const activityEvents = [
      "pointerdown",
      "pointermove",
      "keydown",
      "touchstart",
      "scroll",
    ];
    activityEvents.forEach((event) =>
      window.addEventListener(event, markActivity, { passive: true }),
    );
    document.addEventListener("visibilitychange", markActivity);
    const interval = setInterval(heartbeat, 15 * 1000);
    return () => {
      clearInterval(interval);
      activityEvents.forEach((event) =>
        window.removeEventListener(event, markActivity),
      );
      document.removeEventListener("visibilitychange", markActivity);
    };
  }, []);

  return mutation;
}

export function useConsoleAuthenticatorQuery() {
  return useQuery({
    queryKey: queryKeys.console.authenticator(),
    queryFn: consoleEndpoints.authenticator,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useConsoleAuthenticatorSetupMutation() {
  return useMutation({
    mutationFn: (password) => consoleEndpoints.beginAuthenticatorSetup(password),
  });
}

export function useConsoleAuthenticatorEnableMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code) => consoleEndpoints.enableAuthenticator(code),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.authenticator() });
      toast.success("Authenticator enabled");
    },
  });
}

export function useConsoleAuthenticatorDisableMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code) => consoleEndpoints.disableAuthenticator(code),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.authenticator() });
      toast.success("Authenticator disabled");
    },
  });
}

export function useConsoleRevokeTrustedDevicesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: consoleEndpoints.revokeTrustedDevices,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.authenticator() });
      toast.success("Remembered browsers revoked");
    },
  });
}

export function useConsoleLogoutMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: consoleEndpoints.logout,
    onSuccess: () => {
      clearConsoleToken();
      qc.setQueryData(queryKeys.console.session(), null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] === "console" && q.queryKey[1] !== "session" });
      toast.success("Console session closed");
    },
    onError: () => {
      clearConsoleToken();
      qc.setQueryData(queryKeys.console.session(), null);
    },
  });
}

export function useConsoleEmailDeliverySettingsQuery() {
  return useQuery({
    queryKey: queryKeys.console.emailDelivery(),
    queryFn: consoleEndpoints.emailDeliverySettings,
    staleTime: 15 * 1000,
    retry: false,
  });
}

export function useConsoleUpdateEmailDeliverySettingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ type, enabled }) =>
      consoleEndpoints.updateEmailDeliverySetting(type, enabled),
    onSuccess: (data) => {
      qc.setQueryData(queryKeys.console.emailDelivery(), data);
      toast.success("Email delivery setting updated");
    },
  });
}

export function useConsoleOverviewQuery() {
  return useQuery({
    queryKey: queryKeys.console.overview(),
    queryFn: consoleEndpoints.overview,
    staleTime: 15 * 1000,
    refetchInterval: 30 * 1000,
    retry: false,
  });
}

export function useConsoleHealthQuery() {
  return useQuery({
    queryKey: queryKeys.console.health(),
    queryFn: consoleEndpoints.health,
    staleTime: 10 * 1000,
    refetchInterval: 20 * 1000,
    retry: false,
  });
}

export function useConsoleLogsQuery(params) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: queryKeys.console.logs(clean),
    queryFn: () => consoleEndpoints.logs(clean),
    staleTime: 10 * 1000,
    retry: false,
    placeholderData: (previous) => previous,
  });
}

export function useConsoleResolveLogMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, resolutionNote }) => consoleEndpoints.resolveLog(id, resolutionNote),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.logs() });
      qc.invalidateQueries({ queryKey: queryKeys.console.overview() });
      toast.success("Error marked resolved");
    },
  });
}

export function useConsoleUsersQuery(params) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: queryKeys.console.users(clean),
    queryFn: () => consoleEndpoints.users(clean),
    staleTime: 15 * 1000,
    retry: false,
    placeholderData: (previous) => previous,
  });
}

export function useConsoleUserQuery(id) {
  return useQuery({
    queryKey: queryKeys.console.user(id),
    queryFn: () => consoleEndpoints.user(id),
    enabled: Boolean(id),
    retry: false,
  });
}

export function useConsoleUpdateUserAccessMutation(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => consoleEndpoints.updateUserAccess(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.users() });
      qc.invalidateQueries({ queryKey: queryKeys.console.user(id) });
      qc.invalidateQueries({ queryKey: queryKeys.console.overview() });
      toast.success("Access updated");
    },
  });
}

export function useConsoleEmailsQuery(params) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: queryKeys.console.emails(clean),
    queryFn: () => consoleEndpoints.emails(clean),
    staleTime: 10 * 1000,
    retry: false,
    placeholderData: (previous) => previous,
  });
}

export function useConsoleEmailQuery(id) {
  return useQuery({
    queryKey: queryKeys.console.email(id),
    queryFn: () => consoleEndpoints.email(id),
    enabled: Boolean(id),
    retry: false,
  });
}

export function useConsoleRetryEmailMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => consoleEndpoints.retryEmail(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.emails() });
      qc.invalidateQueries({ queryKey: queryKeys.console.overview() });
      toast.success("Email queued for retry");
    },
  });
}

export function useConsoleDeleteEmailMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => consoleEndpoints.deleteEmail(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.emails() });
      qc.invalidateQueries({ queryKey: queryKeys.console.overview() });
      toast.success("Email log deleted");
    },
  });
}

export function useConsoleTicketsQuery(params) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: queryKeys.console.tickets(clean),
    queryFn: () => consoleEndpoints.tickets(clean),
    staleTime: 10 * 1000,
    retry: false,
    placeholderData: (previous) => previous,
  });
}

export function useConsoleTicketQuery(id) {
  return useQuery({
    queryKey: queryKeys.console.ticket(id),
    queryFn: () => consoleEndpoints.ticket(id),
    enabled: Boolean(id),
    retry: false,
  });
}

function useTicketInvalidation(id) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.console.tickets() });
    qc.invalidateQueries({ queryKey: queryKeys.console.ticket(id) });
    qc.invalidateQueries({ queryKey: queryKeys.console.overview() });
  };
}

export function useConsoleUpdateTicketMutation(id) {
  const invalidate = useTicketInvalidation(id);
  return useMutation({
    mutationFn: (payload) => consoleEndpoints.updateTicket(id, payload),
    onSuccess: () => {
      invalidate();
      toast.success("Ticket updated");
    },
  });
}

export function useConsoleTicketNoteMutation(id) {
  const invalidate = useTicketInvalidation(id);
  return useMutation({
    mutationFn: (payload) => consoleEndpoints.addTicketNote(id, payload),
    onSuccess: () => {
      invalidate();
      toast.success("Note added");
    },
  });
}

export function useConsoleResolveTicketMutation(id) {
  const invalidate = useTicketInvalidation(id);
  return useMutation({
    mutationFn: (resolution) => consoleEndpoints.resolveTicket(id, resolution),
    onSuccess: () => {
      invalidate();
      toast.success("Ticket resolved and customer notified");
    },
  });
}

export function useConsoleIncidentsQuery(params) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: queryKeys.console.incidents(clean),
    queryFn: () => consoleEndpoints.incidents(clean),
    staleTime: 10 * 1000,
    retry: false,
    placeholderData: (previous) => previous,
  });
}

export function useConsoleCreateIncidentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => consoleEndpoints.createIncident(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.incidents() });
      qc.invalidateQueries({ queryKey: queryKeys.console.overview() });
      toast.success("Incident opened");
    },
  });
}

export function useConsoleUpdateIncidentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => consoleEndpoints.updateIncident(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.incidents() });
      qc.invalidateQueries({ queryKey: queryKeys.console.overview() });
      toast.success("Incident updated");
    },
  });
}

export function useConsoleIncidentNoteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => consoleEndpoints.addIncidentNote(id, { body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.console.incidents() });
      toast.success("Incident note added");
    },
  });
}

export function useConsoleRedisConfigsQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.console.redis(),
    queryFn: consoleEndpoints.redisConfigs,
    staleTime: 15 * 1000,
    retry: false,
    enabled,
  });
}

function useRedisInvalidation() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.console.redis() });
    qc.invalidateQueries({ queryKey: queryKeys.console.health() });
    qc.invalidateQueries({ queryKey: queryKeys.console.overview() });
  };
}

export function useConsoleCreateRedisConfigMutation() {
  const invalidate = useRedisInvalidation();
  return useMutation({
    mutationFn: (payload) => consoleEndpoints.createRedisConfig(payload),
    onSuccess: () => {
      invalidate();
      toast.success("Redis connection added");
    },
  });
}

export function useConsoleUpdateRedisConfigMutation() {
  const invalidate = useRedisInvalidation();
  return useMutation({
    mutationFn: ({ id, payload }) =>
      consoleEndpoints.updateRedisConfig(id, payload),
    onSuccess: () => {
      invalidate();
      toast.success("Redis connection updated");
    },
  });
}

export function useConsoleDeleteRedisConfigMutation() {
  const invalidate = useRedisInvalidation();
  return useMutation({
    mutationFn: (id) => consoleEndpoints.deleteRedisConfig(id),
    onSuccess: () => {
      invalidate();
      toast.success("Redis connection removed");
    },
  });
}

export function useConsoleTestRedisConfigMutation() {
  const invalidate = useRedisInvalidation();
  return useMutation({
    mutationFn: (id) => consoleEndpoints.testRedisConfig(id),
    onSuccess: ({ result }) => {
      invalidate();
      if (result?.ok) {
        toast.success(`Connection succeeded in ${result.latencyMs} ms`);
      } else {
        toast.error(result?.message || "Connection test failed");
      }
    },
  });
}
