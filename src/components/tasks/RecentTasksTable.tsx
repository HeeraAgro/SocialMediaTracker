'use client';

import React, { useState } from 'react';
import StatusPill from '@/components/ui/StatusPill';
import EmptyState from '@/components/ui/EmptyState';
import { useAuth } from '@/context/AuthContext';
import { formatTaskAssigneeLabel, getTaskDoneTimestamp } from '@/lib/workflowUtils';
import { ITask, IUser, IVideo } from '@/types';

interface RecentTasksTableProps {
  tasks: ITask[];
  videosMap: Record<string, IVideo>;
  usersMap: Record<string, IUser>;
  onOpenTask: (task: ITask) => void;
  onViewDetails: (videoId: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

const PAGE_SIZE = 12;

export default function RecentTasksTable({
  tasks,
  videosMap,
  usersMap,
  onOpenTask,
  onViewDetails,
  emptyTitle = 'No previous tasks yet.',
  emptyDescription = 'Completed editing, checking, cutting, and publishing tasks will appear here.',
}: RecentTasksTableProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [page, setPage] = useState(1);

  if (!tasks.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const totalPages = Math.max(1, Math.ceil(tasks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageItems = tasks.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div>
      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {pageItems.map((t) => {
          const v = videosMap[t.videoId];
          const doneAt = getTaskDoneTimestamp(t);
          const isCheckerRework = t.stage === 'Checking' && t.status === 'Rework';
          const reworkNote = t.reworkRemark || (isCheckerRework ? v?.lastReworkRemark || '' : '');
          const metaParts = [v?.category, v?.language].filter(Boolean);

          return (
            <div
              key={t._id}
              className="rounded-xl border border-[#e4eae6] bg-[#fafcfb] p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(t.videoId)}
                      className="text-xs font-bold text-[#16734c] hover:underline"
                    >
                      {t.videoId}
                    </button>
                    <span className="rounded-md bg-[#eef2ef] px-2 py-0.5 text-[11px] font-semibold text-[#17231d]">
                      {t.stage}
                    </span>
                    {t.isRework && (
                      <span className="inline-flex rounded-full bg-[#fff4dc] text-[#8f5e08] border border-[#f0cf84] px-2 py-0.5 text-[10.5px] font-semibold">
                        Rework pass
                      </span>
                    )}
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#17231d] mt-1 break-words">
                    {v?.title || '—'}
                  </div>
                  {metaParts.length > 0 && (
                    <div className="text-xs text-[#67766e] mt-0.5">{metaParts.join(' · ')}</div>
                  )}
                </div>

                {isCheckerRework ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fdebea] text-[#a23d38] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0">
                    ↩ Rework
                  </span>
                ) : (
                  <StatusPill status={t.status} isRework={t.isRework} />
                )}
              </div>

              {reworkNote && (
                <div className="text-xs text-[#a23d38] bg-[#fdebea] rounded-lg px-2.5 py-1.5 break-words">
                  ↩ {reworkNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#67766e]">
                <span>{t.acceptedBy ? 'Accepted from open pool' : 'Directly assigned'}</span>
                <span>
                  {new Date(doneAt).toLocaleDateString()} ·{' '}
                  {new Date(doneAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {isAdmin && (
                <div className="text-xs text-[#4f6057]">{formatTaskAssigneeLabel(t, usersMap)}</div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenTask(t)}
                  className="flex-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-1.5 transition-colors"
                >
                  Open
                </button>
                <button
                  type="button"
                  onClick={() => onViewDetails(t.videoId)}
                  className="flex-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#47574e] font-semibold text-xs px-3 py-1.5 transition-colors"
                >
                  Details
                </button>
              </div>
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
                Work Done (Stage)
              </th>
              {isAdmin && (
                <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                  Done By
                </th>
              )}
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Outcome
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Completed On
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((t) => {
              const v = videosMap[t.videoId];
              const doneAt = getTaskDoneTimestamp(t);
              const isCheckerRework = t.stage === 'Checking' && t.status === 'Rework';
              const reworkNote = t.reworkRemark || (isCheckerRework ? v?.lastReworkRemark || '' : '');
              const metaParts = [v?.category, v?.language].filter(Boolean);

              return (
                <tr key={t._id} className="hover:bg-[#fafcfb] border-b border-[#e4eae6] last:border-b-0">
                  <td className="py-3 px-3 whitespace-nowrap text-[13px] align-top">
                    <button
                      type="button"
                      onClick={() => onViewDetails(t.videoId)}
                      className="font-bold text-[#17231d] hover:text-[#16734c] hover:underline"
                    >
                      {t.videoId}
                    </button>
                    {v?.type === 'Child' && v.parentId && (
                      <div className="text-[11px] text-[#67766e]">Part of {v.parentId}</div>
                    )}
                  </td>

                  <td className="py-3 px-3 min-w-[180px] text-[13px] align-top">
                    <div className="font-medium text-[#17231d]">{v?.title || '—'}</div>
                    {metaParts.length > 0 && (
                      <div className="text-xs text-[#67766e] mt-0.5">{metaParts.join(' · ')}</div>
                    )}
                    {reworkNote && (
                      <div className="text-xs text-[#a23d38] mt-0.5 max-w-[340px]">
                        ↩ {reworkNote}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap text-[13px] align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#17231d]">{t.stage}</span>
                      {t.isRework && (
                        <span className="inline-flex rounded-full bg-[#fff4dc] text-[#8f5e08] border border-[#f0cf84] px-2 py-0.5 text-[10.5px] font-semibold">
                          Rework pass
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#67766e] mt-0.5">
                      {t.acceptedBy ? 'Accepted from open pool' : 'Directly assigned'}
                    </div>
                  </td>

                  {isAdmin && (
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-[#67766e] align-top">
                      {formatTaskAssigneeLabel(t, usersMap)}
                    </td>
                  )}

                  <td className="py-3 px-3 whitespace-nowrap align-top">
                    {isCheckerRework ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#fdebea] text-[#a23d38] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">
                        ↩ Sent for Rework
                      </span>
                    ) : (
                      <StatusPill status={t.status} isRework={t.isRework} />
                    )}
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap text-xs text-[#67766e] align-top">
                    <div className="text-[#17231d] font-medium">
                      {new Date(doneAt).toLocaleDateString()}
                    </div>
                    <div className="text-[11px] text-[#67766e]">
                      {new Date(doneAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </td>

                  <td className="py-3 px-3 text-right align-top">
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenTask(t)}
                        className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewDetails(t.videoId)}
                        className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#47574e] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                      >
                        Details
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 mt-3 border-t border-[#e4eae6] text-xs text-[#67766e]">
          <span>
            Showing <b>{startIdx + 1}</b>–<b>{Math.min(startIdx + PAGE_SIZE, tasks.length)}</b> of{' '}
            <b>{tasks.length}</b> previous tasks
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
              className="rounded-[7px] border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] disabled:opacity-50 px-2.5 py-1 font-semibold text-[#17231d]"
            >
              Previous
            </button>
            <span className="px-1.5 font-medium text-[#17231d]">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, Math.min(p, totalPages) + 1))}
              className="rounded-[7px] border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] disabled:opacity-50 px-2.5 py-1 font-semibold text-[#17231d]"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
