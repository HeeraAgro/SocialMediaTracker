'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSWRConfig } from 'swr';
import api, { extractErrorMessage } from '@/lib/api';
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
  const { mutate } = useSWRConfig();

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await api.post<{ user: IUser }>('/api/auth/login', { email, password });
        setUser(res.data.user);
        await mutate(() => true, undefined, { revalidate: false });
        router.replace('/dashboard');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractErrorMessage(err, 'Invalid login details or inactive account'),
        };
      }
    },
    [mutate, router]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } finally {
      setUser(null);
      await mutate(() => true, undefined, { revalidate: false });
      router.replace('/login');
    }
  }, [mutate, router]);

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
