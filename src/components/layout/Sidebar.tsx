'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Film,
  Columns3,
  CheckSquare,
  Users,
  BarChart3,
  Clock,
  Settings,
  Play,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Role } from '@/types';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const NAV_ITEMS: Array<{
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly: boolean;
  hiddenRoles?: Role[];
}> = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, adminOnly: false },
  { href: '/videos', label: 'All Videos', icon: Film, adminOnly: false },
  { href: '/board', label: 'Video Tracking', icon: Columns3, adminOnly: false },
  { href: '/tasks', label: 'My Tasks', icon: CheckSquare, adminOnly: false, hiddenRoles: ['Admin', 'Shooting'] },
  { href: '/team', label: 'Team Members', icon: Users, adminOnly: true },
  { href: '/reports', label: 'Reports', icon: BarChart3, adminOnly: true },
  { href: '/activity', label: 'Activity History', icon: Clock, adminOnly: true },
  { href: '/settings', label: 'Settings', icon: Settings, adminOnly: true },
];

export default function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.adminOnly && user?.role !== 'Admin') return false;
    if (item.hiddenRoles && user?.role && item.hiddenRoles.includes(user.role)) return false;
    return true;
  });

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[256px] md:w-[240px] h-dvh md:h-auto md:min-h-screen overflow-y-auto bg-[#13251c] text-[#dce9e1] px-3.5 py-5 flex flex-col shrink-0 transition-transform duration-200 md:static md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-2 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#23875b] grid place-items-center text-white shrink-0">
              <Play className="w-4 h-4 fill-current" />
            </div>
            <div>
              <strong className="block text-[15px] text-white leading-tight">
                Agro Media Flow
              </strong>
              <span className="text-[11px] text-[#9eb5a7]">Production Workspace</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="md:hidden rounded-lg p-1 text-[#9eb5a7] hover:text-white hover:bg-[#234332]"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-[10px] tracking-[1.2px] text-[#8da596] px-2.5 pt-2 pb-1.5 font-semibold">
          WORKSPACE
        </div>

        <nav className="flex flex-col gap-0.5 flex-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={onClose}
                className={`flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors ${
                  active
                    ? 'bg-[#234332] text-white'
                    : 'text-[#c6d5cc] hover:bg-[#234332]/70 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-[#2b473a] pt-3.5 px-2">
          <div className="text-xs leading-snug">
            <b className="block text-white truncate">{user?.name || '—'}</b>
            <span className="text-[#9eb5a7]">{user?.role || ''}</span>
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-white text-[#17231d] hover:bg-[#f2f6f3] px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </aside>
    </>
  );
}
