'use client';

import React, { useState } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import Sidebar from '@/components/layout/Sidebar';
import Topbar from '@/components/layout/Topbar';
import { IUser } from '@/types';

export default function DashboardShell({
  initialUser,
  children,
}: {
  initialUser: IUser;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AuthProvider initialUser={initialUser}>
      <div className="flex min-h-screen bg-[#f6f8f7] overflow-x-hidden">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="min-w-0 flex-1 flex flex-col">
          <Topbar onMenuClick={() => setSidebarOpen((v) => !v)} />
          <section className="p-3.5 sm:p-6 lg:px-7 max-w-[1360px] w-full mx-auto flex-1 min-w-0">
            {children}
          </section>
        </main>
      </div>
    </AuthProvider>
  );
}
