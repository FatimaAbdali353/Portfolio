import type { ContentType } from '@portfolio/types';
import { QueryClient, useQuery } from '@tanstack/react-query';
import { fetchContent } from './client';

/** One minute of freshness: pages feel instant when moving around, and edits show up soon after publishing. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } },
  });
}

export function useContent<K extends ContentType>(type: K) {
  return useQuery({ queryKey: ['content', type], queryFn: () => fetchContent(type) });
}
