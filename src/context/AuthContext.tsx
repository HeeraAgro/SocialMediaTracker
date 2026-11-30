'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import api, { apiFetcher, extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { DashboardPayload } from '@/hooks/useDashboard';
import { IUser } from '@/types';

interface AuthContextValue {
  user: IUser | null;
  setUser: (user: IUser | null) => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({
  initialUser = null,
  children,
}: {
  initialUser?: IUser | null;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<IUser | null>(initialUser);
  const router = useRouter();
  const queryClient = useQueryClient();

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await api.post<{ user: IUser }>('/api/auth/login', { email, password });
        setUser(res.data.user);
        queryClient.clear();
        void queryClient.prefetchQuery({
          queryKey: queryKeys.dashboard,
          queryFn: ({ signal }) => apiFetcher<DashboardPayload>('/api/dashboard', signal),
        });
        router.replace('/dashboard');
        router.refresh();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractErrorMessage(err, 'Invalid login details or inactive account'),
        };
      }
    },
    [queryClient, router]
  );

  const logout = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.setDefaultOptions({ queries: { enabled: false } });
    try {
      await api.post('/api/auth/logout');
    } finally {
      setUser(null);
      if (typeof window !== 'undefined') {
        window.location.replace('/login');
      } else {
        queryClient.clear();
        router.replace('/login');
      }
    }
  }, [queryClient, router]);

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
