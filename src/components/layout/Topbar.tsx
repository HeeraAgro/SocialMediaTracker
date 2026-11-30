'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const TITLE_MAP: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/videos': 'All Videos',
  '/board': 'Video Tracking',
  '/tasks': 'My Tasks',
  '/team': 'Team Members',
  '/reports': 'Reports',
  '/activity': 'Activity History',
  '/settings': 'Settings',
};

export default function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const title = TITLE_MAP[pathname] || 'Dashboard';

  return (
    <header className="h-[60px] sm:h-[62px] bg-white border-b border-[#e4eae6] flex items-center justify-between gap-2 px-3.5 sm:px-7 sticky top-0 z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="md:hidden inline-flex items-center justify-center rounded-lg border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] text-[#17231d] p-2 shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <h1 className="text-[16px] sm:text-[17px] font-bold text-[#17231d] truncate">{title}</h1>
      </div>

      <div className="flex items-center gap-2 shrink-0 min-w-0">
        <span className="hidden sm:inline text-xs text-[#67766e]">{user?.role || ''}</span>
        <div className="w-8 h-8 rounded-full grid place-items-center bg-[#e8f5ee] text-[#16734c] font-bold text-[13px] shrink-0">
          {user?.name?.[0]?.toUpperCase() || 'A'}
        </div>
        <b className="text-[13px] sm:text-[13.5px] text-[#17231d] max-w-[100px] sm:max-w-[180px] md:max-w-none truncate">
          {user?.name || ''}
        </b>
      </div>
    </header>
  );
}
