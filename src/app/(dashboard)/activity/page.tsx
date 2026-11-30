'use client';

import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import PaginationBar from '@/components/ui/PaginationBar';
import { useLogs } from '@/hooks/useAdminData';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime } from '@/lib/workflowUtils';

const PAGE_SIZE = 20;

export default function ActivityHistoryPage() {
  const { user } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { logs, pagination, isLoading, isPlaceholderData, error } = useLogs(
    page,
    PAGE_SIZE,
    debouncedSearch
  );

  if (user?.role !== 'Admin') {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-sm text-[#67766e]">
        Access restricted.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[20px] sm:text-[21px] font-bold text-[#17231d]">
            Activity History
          </h2>
          <p className="text-[13px] text-[#67766e]">
            Latest workflow actions across the production pipeline.
          </p>
        </div>
        <span className="self-start sm:self-auto inline-flex items-center rounded-full bg-[#eef2ef] text-[#4f6057] px-2.5 py-0.5 text-[11px] font-semibold">
          {pagination.total} log{pagination.total === 1 ? '' : 's'}
        </span>
      </div>

      <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)] space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[210px] sm:max-w-[380px]">
            <Search className="w-4 h-4 text-[#67766e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by Video ID, action, or person..."
              className="w-full rounded-lg border border-[#d9e3dd] bg-white pl-9 pr-8 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#67766e] hover:text-[#17231d]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {isLoading && logs.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#67766e]">
            Loading activity history...
          </div>
        ) : error ? (
          <div className="py-8 text-center text-sm text-[#a23d38]">
            Unable to load activity history.
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            title={debouncedSearch ? 'No matching activity logs' : 'No activity yet.'}
            description={
              debouncedSearch ? 'Try clearing your search query.' : undefined
            }
          />
        ) : (
          <div>
            <div
              className={`space-y-2 transition-opacity ${
                isPlaceholderData ? 'opacity-60' : 'opacity-100'
              }`}
            >
              {logs.map((l) => (
                <div
                  key={l._id}
                  className="border border-[#e4eae6] rounded-[9px] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <strong className="block text-[13px] text-[#17231d] break-words">
                      {l.videoId ? `${l.videoId} · ` : ''}
                      {l.action}
                    </strong>
                    <small className="text-xs text-[#67766e] break-words block">
                      {l.by} {l.detail ? `— ${l.detail}` : ''}
                    </small>
                  </div>
                  <small className="text-xs text-[#67766e] whitespace-nowrap shrink-0">
                    {formatDateTime(l.at)}
                  </small>
                </div>
              ))}
            </div>

            <PaginationBar
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={pagination.total}
              itemLabel="logs"
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
