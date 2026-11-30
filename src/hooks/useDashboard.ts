'use client';

import useSWR from 'swr';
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
  const { data, error, isLoading, mutate } = useSWR<DashboardPayload>('/api/dashboard');
  return { data, error, isLoading, mutate };
}
