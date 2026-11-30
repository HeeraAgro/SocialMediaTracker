'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetcher } from '@/lib/api';
import { invalidateWorkflowQueries, queryKeys } from '@/lib/queryKeys';
import { ITask, IUser, IVideo } from '@/types';

export interface TasksPayload {
  tasks: ITask[];
  teamAccepted: ITask[];
  videosMap: Record<string, IVideo>;
  users: IUser[];
}

export function useTasks(enabled = true) {
  const queryClient = useQueryClient();

  const { data, error, isLoading, isFetching } = useQuery<TasksPayload>({
    queryKey: queryKeys.tasks,
    queryFn: ({ signal }) => apiFetcher<TasksPayload>('/api/tasks', signal),
    enabled,
  });

  const mutate = useCallback(
    () => invalidateWorkflowQueries(queryClient),
    [queryClient]
  );

  return { data, error, isLoading, isFetching, mutate };
}
