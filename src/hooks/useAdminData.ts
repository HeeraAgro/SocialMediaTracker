'use client';

import useSWR from 'swr';
import { ILog, IUser, ReportsPayload, Role } from '@/types';

export function useUsers(role?: Role, activeOnly = false) {
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (activeOnly) params.set('activeOnly', 'true');
  const qs = params.toString();
  const url = qs ? `/api/users?${qs}` : '/api/users';

  const { data, error, isLoading, mutate } = useSWR<{ users: IUser[] }>(url);
  return { users: data?.users || [], error, isLoading, mutate };
}

export function useReports(from = '', to = '') {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (from || to) {
    params.set('tzOffset', String(new Date().getTimezoneOffset()));
  }
  const qs = params.toString();
  const url = qs ? `/api/reports?${qs}` : '/api/reports';

  const { data, error, isLoading, mutate } = useSWR<ReportsPayload>(url);
  return { data, error, isLoading, mutate };
}

export function useLogs() {
  const { data, error, isLoading, mutate } = useSWR<{ logs: ILog[] }>('/api/logs');
  return { logs: data?.logs || [], error, isLoading, mutate };
}
