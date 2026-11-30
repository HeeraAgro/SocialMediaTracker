'use client';

import React from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { useLogs } from '@/hooks/useAdminData';
import { useAuth } from '@/context/AuthContext';

export default function ActivityHistoryPage() {
  const { user } = useAuth();
  const { logs, isLoading, error } = useLogs();

  if (user?.role !== 'Admin') {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-sm text-[#67766e]">
        Access restricted.
      </div>
    );
  }

  if (isLoading && !logs.length) {
    return <div className="py-16 text-center text-sm text-[#67766e]">Loading activity history...</div>;
  }

  if (error) {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-center text-sm text-[#a23d38]">
        Unable to load activity history.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[21px] font-bold text-[#17231d]">Activity History</h2>
        <p className="text-[13px] text-[#67766e]">Latest workflow actions.</p>
      </div>

      <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
        {logs.length === 0 ? (
          <EmptyState title="No activity yet." />
        ) : (
          <div className="space-y-2">
            {logs.map((l) => (
              <div
                key={l._id}
                className="border border-[#e4eae6] rounded-[9px] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <strong className="block text-[13px] text-[#17231d]">
                    {l.videoId ? `${l.videoId} · ` : ''}
                    {l.action}
                  </strong>
                  <small className="text-xs text-[#67766e]">
                    {l.by} {l.detail ? `— ${l.detail}` : ''}
                  </small>
                </div>
                <small className="text-xs text-[#67766e] whitespace-nowrap">
                  {new Date(l.at).toLocaleString()}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
