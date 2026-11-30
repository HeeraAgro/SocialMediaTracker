'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetcher } from '@/lib/api';
import { invalidateWorkflowQueries, queryKeys } from '@/lib/queryKeys';
import { ILog, ITask, IUser, IVideo, Stage, VideoAuditRecord } from '@/types';

export interface DashboardPayload {
  stats: {
    totalVideos: number;
    mainVideos: number;
    childVideos: number;
    activeTeam: number;
    roleCount: number;
    activeTasks: number;
    openTasksCount: number;
    myActiveTasksCount: number;
    inProgressCount: number;
    completedCount: number;
    publishedCount: number;
    inPipelineCount?: number;
    stageCounts: Record<Stage, number>;
  };
  recentMainVideos: IVideo[];
  tasks: ITask[];
  teamAccepted: ITask[];
  videoAudits?: VideoAuditRecord[];
  videosMap: Record<string, IVideo>;
  users: IUser[];
  logs: ILog[];
}

export function useDashboard() {
  const queryClient = useQueryClient();

  const { data, error, isLoading, isFetching } = useQuery<DashboardPayload>({
    queryKey: queryKeys.dashboard,
    queryFn: ({ signal }) => apiFetcher<DashboardPayload>('/api/dashboard', signal),
  });

  const mutate = useCallback(
    () => invalidateWorkflowQueries(queryClient),
    [queryClient]
  );

  return { data, error, isLoading, isFetching, mutate };
}
