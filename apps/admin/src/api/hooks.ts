import type { ContentType, ContentVersion, UploadKind } from '@portfolio/types';
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
