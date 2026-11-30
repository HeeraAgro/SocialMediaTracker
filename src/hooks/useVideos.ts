'use client';

import { useCallback } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetcher } from '@/lib/api';
import { invalidateWorkflowQueries, queryKeys } from '@/lib/queryKeys';
import { ILog, IUser, IVideo } from '@/types';

export interface VideosPayload {
  videos: IVideo[];
  videosMap: Record<string, IVideo>;
  users: IUser[];
  logs: ILog[];
}

export function useVideos(scope: 'visible' | 'board' | 'all' = 'visible') {
  const queryClient = useQueryClient();
  const url = scope === 'visible' ? '/api/videos' : `/api/videos?scope=${scope}`;

  const { data, error, isLoading, isFetching } = useQuery<VideosPayload>({
    queryKey: queryKeys.videos(scope),
    queryFn: ({ signal }) => apiFetcher<VideosPayload>(url, signal),
    placeholderData: keepPreviousData,
  });

  const mutate = useCallback(
    () => invalidateWorkflowQueries(queryClient),
    [queryClient]
  );

  return { data, error, isLoading, isFetching, mutate };
}
