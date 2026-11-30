'use client';

import useSWR from 'swr';
import { ITask, IUser, IVideo } from '@/types';

export interface TasksPayload {
  tasks: ITask[];
  teamAccepted: ITask[];
  videosMap: Record<string, IVideo>;
  users: IUser[];
}

export function useTasks() {
  const { data, error, isLoading, mutate } = useSWR<TasksPayload>('/api/tasks');
  return { data, error, isLoading, mutate };
}
