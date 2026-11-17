import type {
  AnalyticsSummary,
  ContentType,
  ContentVersion,
  DeploymentEnvironment,
  DeploymentRecord,
  ConnectionRecord,
  ErrorRecord,
  ProposalDecision,
  ProposalRecord,
  NotificationRecord,
  UploadKind,
} from '@portfolio/types';
import {
  QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { AdminEntry } from './client';
import { adminFetch } from './client';
import { deleteUpload, listUploads } from './uploads';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 15_000, retry: 0, refetchOnWindowFocus: false } },
  });
}

/** Every item of one type (or of all types) that is not in the Trash. */
export function useEntries(type?: ContentType) {
  return useQuery({
    queryKey: ['entries', type ?? 'all'],
    queryFn: async () =>
      (await adminFetch<{ items: AdminEntry[] }>(`/api/drafts${type ? `?type=${type}` : ''}`))
        .items,
  });
}

export function useTrash() {
  return useQuery({
    queryKey: ['trash'],
    queryFn: async () => (await adminFetch<{ items: AdminEntry[] }>('/api/trash')).items,
  });
}

export function useActivity() {
  return useQuery({
    queryKey: ['activity'],
    queryFn: async () => (await adminFetch<{ items: ContentVersion[] }>('/api/history')).items,
  });
}

/** After any change, every list is refreshed so nothing on screen is out of date. */
function useRefresh() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['entries'] }),
      client.invalidateQueries({ queryKey: ['trash'] }),
      client.invalidateQueries({ queryKey: ['activity'] }),
      client.invalidateQueries({ queryKey: ['history'] }),
    ]);
}

export function useSaveDraft() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({
      id,
      type,
      data,
    }: {
      id: string | null;
      type: ContentType;
      data: Record<string, unknown>;
    }) =>
      id
        ? adminFetch<AdminEntry>(`/api/drafts/${id}`, { method: 'PUT', body: { data } })
        : adminFetch<AdminEntry>('/api/drafts', { method: 'POST', body: { type, data } }),
    onSuccess: refresh,
  });
}

export function usePublish() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => adminFetch<AdminEntry>(`/api/publish/${id}`, { method: 'POST' }),
    onSuccess: refresh,
  });
}

export function useMoveToTrash() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => adminFetch<AdminEntry>(`/api/drafts/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}

export function useRestoreFromTrash() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) =>
      adminFetch<AdminEntry>(`/api/trash/${id}/restore`, { method: 'POST' }),
    onSuccess: refresh,
  });
}

export function useDeleteForever() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => adminFetch<undefined>(`/api/trash/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}

/** The finished uploads of one kind that belong to one item. */
export function useUploads(entryId: string | null, kind: UploadKind) {
  return useQuery({
    queryKey: ['uploads', entryId, kind],
    queryFn: () => listUploads(entryId ?? '', kind),
    enabled: entryId !== null,
  });
}

export function useDeleteUpload() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteUpload(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['uploads'] }),
  });
}

export function useRefreshUploads() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ['uploads'] });
}

/** Every saved version of one item, newest first. */
export function useHistory(entryId: string | null) {
  return useQuery({
    queryKey: ['history', entryId],
    queryFn: async () =>
      (await adminFetch<{ items: ContentVersion[] }>(`/api/history/${entryId ?? ''}`)).items,
    enabled: entryId !== null,
  });
}

/** Brings an old version back as a NEW DRAFT (the website is not touched until you publish). */
export function useRestoreVersion() {
  const refresh = useRefresh();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version: number }) =>
      adminFetch<AdminEntry>(`/api/history/${id}/restore`, { method: 'POST', body: { version } }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['history'] });
      await refresh();
    },
  });
}

interface NotificationPage {
  items: NotificationRecord[];
  unread: number;
  nextBefore: string | null;
}

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: ['notifications'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      adminFetch<NotificationPage>(
        `/api/notifications?limit=30${pageParam ? `&before=${encodeURIComponent(pageParam)}` : ''}`,
      ),
    getNextPageParam: (last) => last.nextBefore ?? undefined,
  });
}

/** The number on the bell. Checked again every minute while the dashboard is open. */
export function useUnreadCount() {
  return useQuery({
    queryKey: ['unread'],
    queryFn: async () =>
      (await adminFetch<{ count: number }>('/api/notifications/unread-count')).count,
    refetchInterval: 60_000,
  });
}

export function useOpenNotification() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      adminFetch<NotificationRecord>(`/api/notifications/${id}/open`, { method: 'POST' }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['unread'] });
      await client.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useErrors() {
  return useQuery({
    queryKey: ['errors'],
    queryFn: async () =>
      (await adminFetch<{ items: ErrorRecord[] }>('/api/errors?limit=100')).items,
  });
}

export function useClearErrors() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => adminFetch<undefined>('/api/errors', { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['errors'] }),
  });
}

/** Saves a new order for the items of one section (the website follows it). */
export function useReorder() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (ids: string[]) =>
      adminFetch<{ ok: true }>('/api/reorder', { method: 'POST', body: { ids } }),
    onSuccess: refresh,
  });
}

export function useDeployments(environment: DeploymentEnvironment) {
  return useQuery({
    queryKey: ['deployments', environment],
    queryFn: () =>
      adminFetch<{
        items: DeploymentRecord[];
        configured: boolean;
        currentProductionId: string | null;
      }>(`/api/deployments?environment=${environment}&limit=30`),
  });
}

/** Copies the latest website versions from Vercel into the dashboard. */
export function useSyncDeployments() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => adminFetch<{ synced: number }>('/api/deployments/sync', { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['deployments'] }),
  });
}

/** Points PRODUCTION traffic at an earlier website version. */
export function useRollback() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      adminFetch<{ ok: true }>(`/api/deployments/${id}/rollback`, {
        method: 'POST',
        body: { confirm: 'ROLLBACK' },
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['deployments'] });
      await client.invalidateQueries({ queryKey: ['notifications'] });
      await client.invalidateQueries({ queryKey: ['unread'] });
    },
  });
}

export function useProposals(decision?: ProposalDecision) {
  return useQuery({
    queryKey: ['proposals', decision ?? 'all'],
    queryFn: async () =>
      (
        await adminFetch<{ items: ProposalRecord[] }>(
          `/api/proposals${decision ? `?decision=${decision}` : ''}`,
        )
      ).items,
  });
}

/** Approving saves the AI assistant's suggestion as DRAFTS (never published); rejecting changes nothing. */
export function useDecideProposal() {
  const refresh = useRefresh();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      adminFetch<ProposalRecord>(`/api/proposals/${id}/${decision}`, { method: 'POST' }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['proposals'] });
      await client.invalidateQueries({ queryKey: ['notifications'] });
      await client.invalidateQueries({ queryKey: ['unread'] });
      await refresh();
    },
  });
}

export function useConnections() {
  return useQuery({
    queryKey: ['connections'],
    queryFn: async () =>
      (await adminFetch<{ items: ConnectionRecord[] }>('/api/oauth/connections')).items,
  });
}

export function useDisconnect() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (clientId: string) =>
      adminFetch<undefined>(`/api/oauth/connections/${clientId}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['connections'] }),
  });
}

export function useOAuthClient(clientId: string | null) {
  return useQuery({
    queryKey: ['oauth-client', clientId],
    queryFn: () =>
      adminFetch<{ clientId: string; clientName: string; redirectHosts: string[] }>(
        `/api/oauth/clients/${clientId ?? ''}`,
      ),
    enabled: clientId !== null,
    retry: false,
  });
}

export function useAnalytics(days: number) {
  return useQuery({
    queryKey: ['analytics', days],
    queryFn: () => adminFetch<AnalyticsSummary>(`/api/analytics?days=${String(days)}`),
  });
}
