import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AUTH_COOKIE_NAME, verifyToken } from '@/lib/auth';
import DashboardShell from '@/components/layout/DashboardShell';
import { IUser } from '@/types';

export const dynamic = 'force-dynamic';

export default async function DashboardGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect('/login');

  const payload = await verifyToken(token);
  if (!payload) redirect('/login');

  const initialUser: IUser = {
    _id: payload.id,
    name: payload.name,
    email: payload.email,
    phone: '',
    role: payload.role,
    employeeId: payload.employeeId || '',
    active: true,
    joiningDate: '',
    createdAt: '',
  };

  return <DashboardShell initialUser={initialUser}>{children}</DashboardShell>;
}
