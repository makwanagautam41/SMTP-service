import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supportEndpoints } from "@/lib/endpoints";
import { queryKeys } from "@/lib/query-keys";

export function useContactMutation() {
  return useMutation({
    mutationFn: (payload) => supportEndpoints.contact(payload),
    onSuccess: () => {
      toast.success("Your request has been received");
    },
  });
}

export function useMyTicketsQuery(params) {
  return useQuery({
    queryKey: queryKeys.support.myTickets(params),
    queryFn: () => supportEndpoints.myTickets(params),
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
}

export function useMyTicketQuery(id) {
  return useQuery({
    queryKey: queryKeys.support.myTicket(id),
    queryFn: () => supportEndpoints.myTicket(id),
    enabled: Boolean(id),
    staleTime: 30 * 1000,
  });
}

export function useReplyTicketMutation(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ body, clientRequestId }) =>
      supportEndpoints.reply(id, body, clientRequestId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.support.myTickets() });
      qc.invalidateQueries({ queryKey: queryKeys.support.myTicket(id) });
      toast.success("Reply sent");
    },
  });
}

export function useMyIssuesQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.support.issues(),
    queryFn: supportEndpoints.myIssues,
    staleTime: 60 * 1000,
    enabled,
  });
}

export function usePublicIncidentsQuery() {
  return useQuery({
    queryKey: queryKeys.support.incidents(),
    queryFn: supportEndpoints.publicIncidents,
    staleTime: 60 * 1000,
  });
}
