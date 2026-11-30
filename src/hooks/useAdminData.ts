'use client';

import { useCallback } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetcher } from '@/lib/api';
import {
  invalidateUserQueries,
  invalidateWorkflowQueries,
  queryKeys,
} from '@/lib/queryKeys';
import { ILog, IUser, ReportsPayload, Role } from '@/types';

export function useUsers(role?: Role, activeOnly = false) {
  const queryClient = useQueryClient();
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (activeOnly) params.set('activeOnly', 'true');
  const qs = params.toString();
  const url = qs ? `/api/users?${qs}` : '/api/users';

  const { data, error, isLoading, isFetching } = useQuery<{ users: IUser[] }>({
    queryKey: queryKeys.users(role, activeOnly),
    queryFn: ({ signal }) => apiFetcher<{ users: IUser[] }>(url, signal),
    placeholderData: keepPreviousData,
  });

  const mutate = useCallback(
    () => invalidateUserQueries(queryClient),
    [queryClient]
  );

  return { users: data?.users || [], error, isLoading, isFetching, mutate };
}

export function useReports(from = '', to = '') {
  const queryClient = useQueryClient();
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (from || to) {
    params.set('tzOffset', String(new Date().getTimezoneOffset()));
  }
  const qs = params.toString();
  const url = qs ? `/api/reports?${qs}` : '/api/reports';

  const { data, error, isLoading, isFetching } = useQuery<ReportsPayload>({
    queryKey: queryKeys.reports(from, to),
    queryFn: ({ signal }) => apiFetcher<ReportsPayload>(url, signal),
    placeholderData: keepPreviousData,
  });

  const mutate = useCallback(
    () => invalidateWorkflowQueries(queryClient),
    [queryClient]
  );

  return { data, error, isLoading, isFetching, mutate };
}

export interface LogsPayload {
  logs: ILog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function useLogs(page = 1, limit = 20, search = '') {
  const queryClient = useQueryClient();
  const trimmed = search.trim();
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (trimmed) params.set('search', trimmed);
  const url = `/api/logs?${params.toString()}`;

  const { data, error, isLoading, isFetching, isPlaceholderData } = useQuery<LogsPayload>({
    queryKey: queryKeys.logs(page, limit, trimmed),
    queryFn: ({ signal }) => apiFetcher<LogsPayload>(url, signal),
    placeholderData: keepPreviousData,
  });

  const mutate = useCallback(
    () => invalidateWorkflowQueries(queryClient),
    [queryClient]
  );

  return {
    logs: data?.logs || [],
    pagination: data?.pagination || { page: 1, limit, total: 0, totalPages: 1 },
    error,
    isLoading,
    isFetching,
    isPlaceholderData,
    mutate,
  };
}
