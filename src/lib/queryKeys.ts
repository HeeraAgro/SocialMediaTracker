import { QueryClient } from '@tanstack/react-query';
import { Role } from '@/types';

export const queryKeys = {
  dashboard: ['dashboard'] as const,
  videosAll: ['videos'] as const,
  videos: (scope: 'visible' | 'board' | 'all') => ['videos', scope] as const,
  videoDetailsAll: ['video-details'] as const,
  videoDetails: (videoId: string) => ['video-details', videoId] as const,
  tasks: ['tasks'] as const,
  taskDetailAll: ['task-detail'] as const,
  taskDetail: (taskId: string) => ['task-detail', taskId] as const,
  usersAll: ['users'] as const,
  users: (role?: Role, activeOnly = false) =>
    ['users', { role: role || '', activeOnly }] as const,
  reportsAll: ['reports'] as const,
  reports: (from: string, to: string) => ['reports', { from, to }] as const,
  logsAll: ['logs'] as const,
  logs: (page: number, limit: number, search: string) =>
    ['logs', { page, limit, search }] as const,
};

export async function invalidateWorkflowQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    queryClient.invalidateQueries({ queryKey: queryKeys.videosAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reportsAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.logsAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.videoDetailsAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.taskDetailAll }),
  ]);
}

export async function invalidateUserQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.usersAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    queryClient.invalidateQueries({ queryKey: queryKeys.videosAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reportsAll }),
  ]);
}
