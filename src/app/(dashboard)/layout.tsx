import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AUTH_COOKIE_NAME, verifyToken } from '@/lib/auth';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import DashboardShell from '@/components/layout/DashboardShell';
import { serializeUser } from '@/controllers/userController';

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

  await dbConnect();
  const dbUser = await User.findById(payload.id).lean();
  if (!dbUser || !dbUser.active) {
    redirect('/login');
  }

  const initialUser = serializeUser(dbUser);

  return <DashboardShell initialUser={initialUser}>{children}</DashboardShell>;
}
