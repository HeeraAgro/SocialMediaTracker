'use client';

import React, { useState } from 'react';
import { useSWRConfig } from 'swr';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import api, { extractErrorMessage } from '@/lib/api';

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { mutate } = useSWRConfig();
  const [isResetting, setIsResetting] = useState(false);

  if (user?.role !== 'Admin') {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-sm text-[#67766e]">
        Access restricted.
      </div>
    );
  }

  const handleResetDemo = async () => {
    if (!window.confirm('Reset all videos, tasks, logs, and demo users? This cannot be undone.')) {
      return;
    }
    if (isResetting) return;
    setIsResetting(true);
    try {
      await api.post('/api/admin/reset-demo');
      await mutate(() => true, undefined, { revalidate: false });
      showToast('Demo data reset — signing out to refresh admin session');
      await logout();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to reset demo data'), 'error');
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[21px] font-bold text-[#17231d]">Settings</h2>
        <p className="text-[13px] text-[#67766e]">Manage the Agro Media Flow database.</p>
      </div>

      <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
        <h3 className="text-[15px] font-bold text-[#17231d] mb-2">Demo Data Reset</h3>
        <p className="text-[13px] text-[#67766e] mb-4">
          Reset all users, videos, tasks and activity logs in MongoDB to the original sample setup.
        </p>
        <button
          type="button"
          disabled={isResetting}
          onClick={handleResetDemo}
          className="rounded-lg bg-[#c0392b] hover:bg-[#a52f23] disabled:opacity-60 text-white font-semibold text-[13px] px-4 py-2 transition-colors"
        >
          {isResetting ? 'Resetting...' : 'Reset Demo Data'}
        </button>
      </div>
    </div>
  );
}
