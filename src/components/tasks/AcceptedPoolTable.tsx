'use client';

import React, { useState } from 'react';
import StatusPill from '@/components/ui/StatusPill';
import EmptyState from '@/components/ui/EmptyState';
import PaginationBar from '@/components/ui/PaginationBar';
import { getVideoOpenRole } from '@/lib/workflowUtils';
import { ITask, IUser, IVideo } from '@/types';

interface AcceptedPoolTableProps {
  tasks: ITask[];
  videosMap: Record<string, IVideo>;
  usersMap: Record<string, IUser>;
  onViewDetails: (videoId: string) => void;
  pageSize?: number;
}

export default function AcceptedPoolTable({
  tasks,
  videosMap,
  usersMap,
  onViewDetails,
  pageSize = 10,
}: AcceptedPoolTableProps) {
  const [page, setPage] = useState(1);

  if (!tasks.length) {
    return <EmptyState title="No team-accepted tasks yet." />;
  }

  const totalPages = Math.max(1, Math.ceil(tasks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageItems = tasks.slice(startIdx, startIdx + pageSize);

  return (
    <div>
      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {pageItems.map((t) => {
          const v = videosMap[t.videoId];
          const accUser = t.acceptedBy ? usersMap[t.acceptedBy] : null;
          return (
            <div
              key={t._id}
              className="rounded-xl border border-[#e4eae6] bg-[#fafcfb] p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-xs text-[#16734c]">{t.videoId}</b>
                    <span className="rounded-md bg-[#eef2ef] px-2 py-0.5 text-[11px] font-semibold text-[#17231d]">
                      {t.stage}
                    </span>
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#17231d] mt-1 break-words">
                    {v?.title || '—'}
                  </div>
                </div>
                {v && (
                  <StatusPill
                    status={v.status}
                    openRole={v.status === 'Open' ? getVideoOpenRole(v) : null}
                    isRework={v.isRework}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f6ee] text-[#115e3b] border border-[#a9dfc2] px-2.5 py-0.5 text-[11px] font-semibold">
                  ✓ {accUser?.name || '—'}
                </span>
                <span className="text-[#67766e]">
                  {t.acceptedAt ? new Date(t.acceptedAt).toLocaleString() : '—'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onViewDetails(t.videoId)}
                className="w-full rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-1.5 transition-colors"
              >
                Details
              </button>
            </div>
          );
        })}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Video ID
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Video Name
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Stage
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Accepted By
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Accepted On
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Video Status
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((t) => {
              const v = videosMap[t.videoId];
              const accUser = t.acceptedBy ? usersMap[t.acceptedBy] : null;
              return (
                <tr key={t._id} className="hover:bg-[#fafcfb] border-b border-[#e4eae6] last:border-b-0">
                  <td className="py-3 px-3 whitespace-nowrap text-[13px]">
                    <b>{t.videoId}</b>
                  </td>
                  <td className="py-3 px-3 min-w-[170px] text-[13px]">{v?.title || '—'}</td>
                  <td className="py-3 px-3 whitespace-nowrap text-[13px]">{t.stage}</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f6ee] text-[#115e3b] border border-[#a9dfc2] px-2.5 py-0.5 text-[11px] font-semibold">
                      ✓ {accUser?.name || '—'}
                    </span>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-xs text-[#67766e]">
                    {t.acceptedAt ? new Date(t.acceptedAt).toLocaleString() : '—'}
                  </td>
                  <td className="py-3 px-3">
                    {v ? (
                      <StatusPill
                        status={v.status}
                        openRole={v.status === 'Open' ? getVideoOpenRole(v) : null}
                        isRework={v.isRework}
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onViewDetails(t.videoId)}
                      className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={safePage}
        pageSize={pageSize}
        totalItems={tasks.length}
        itemLabel="tasks"
        onPageChange={setPage}
      />
    </div>
  );
}
