'use client';

import useSWR from 'swr';
import { ILog, IUser, IVideo } from '@/types';

export interface VideosPayload {
  videos: IVideo[];
  videosMap: Record<string, IVideo>;
  users: IUser[];
  logs: ILog[];
}

export function useVideos(scope: 'visible' | 'board' | 'all' = 'visible') {
  const url = scope === 'visible' ? '/api/videos' : `/api/videos?scope=${scope}`;
  const { data, error, isLoading, mutate } = useSWR<VideosPayload>(url);
  return { data, error, isLoading, mutate };
}
