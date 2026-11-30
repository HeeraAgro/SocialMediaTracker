'use client';

import React, { useState } from 'react';
import StatusPill from '@/components/ui/StatusPill';
import EmptyState from '@/components/ui/EmptyState';
import PaginationBar from '@/components/ui/PaginationBar';
import { useAuth } from '@/context/AuthContext';
import {
  formatTaskAssigneeLabel,
  getTaskRole,
  isTaskOpen,
} from '@/lib/workflowUtils';
import { ITask, IUser, IVideo } from '@/types';

interface TaskTableProps {
  tasks: ITask[];
  videosMap: Record<string, IVideo>;
  usersMap: Record<string, IUser>;
  onAcceptTask: (taskId: string) => void;
  onOpenTask: (task: ITask) => void;
  onViewDetails?: (videoId: string) => void;
  acceptingTaskId?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  pageSize?: number;
}

export default function TaskTable({
  tasks,
  videosMap,
  usersMap,
  onAcceptTask,
  onOpenTask,
  onViewDetails,
  acceptingTaskId = null,
  emptyTitle = 'No tasks assigned or open for you.',
  emptyDescription = '',
  pageSize = 10,
}: TaskTableProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [page, setPage] = useState(1);

  if (!tasks.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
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
          const open = isTaskOpen(t);
          const role = getTaskRole(t);
          const canAccept = open && user?.role === role;
          const reworkNote =
            t.reworkRemark ||
            (t.status === 'Rework' ||
            t.isRework ||
            (t.stage === 'Checking' && v?.reworkHistory?.length && t.status !== 'Completed')
              ? v?.lastReworkRemark || ''
              : '');

          return (
            <div
              key={t._id}
              className="rounded-xl border border-[#e4eae6] bg-[#fafcfb] p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {onViewDetails ? (
                      <button
                        type="button"
                        onClick={() => onViewDetails(t.videoId)}
                        className="text-xs font-bold text-[#16734c] hover:underline"
                      >
                        {t.videoId}
                      </button>
                    ) : (
                      <b className="text-xs text-[#17231d]">{t.videoId}</b>
                    )}
                    <span className="rounded-md bg-[#eef2ef] px-2 py-0.5 text-[11px] font-semibold text-[#17231d]">
                      {t.stage}
                    </span>
                    {v?.type === 'Child' && v.parentId && (
                      <span className="text-[11px] text-[#67766e]">Part of {v.parentId}</span>
                    )}
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#17231d] mt-1 break-words">
                    {v?.title || '—'}
                  </div>
                  {(v?.category || v?.language) && (
                    <div className="text-xs text-[#67766e] mt-0.5">
                      {[v.category, v.language].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                <StatusPill status={t.status} openRole={open ? role : null} isRework={t.isRework} />
              </div>

              {reworkNote && (
                <div className="text-xs text-[#a23d38] bg-[#fdebea] rounded-lg px-2.5 py-1.5 break-words">
                  ↩ {reworkNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#67766e]">
                <span>{new Date(t.createdAt).toLocaleDateString()}</span>
                {isAdmin && <span>{formatTaskAssigneeLabel(t, usersMap)}</span>}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canAccept && (
                  <button
                    type="button"
                    disabled={acceptingTaskId === t._id}
                    onClick={() => onAcceptTask(t._id)}
                    className="flex-1 rounded-[7px] bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-3 py-2 transition-colors"
                  >
                    {acceptingTaskId === t._id ? '...' : '✓ Accept'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenTask(t)}
                  className="flex-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-2 transition-colors"
                >
                  {open && !canAccept ? 'View' : 'Open'}
                </button>
                {onViewDetails && (
                  <button
                    type="button"
                    onClick={() => onViewDetails(t.videoId)}
                    className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#47574e] font-semibold text-xs px-3 py-2 transition-colors"
                  >
                    Details
                  </button>
                )}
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
                Stage
              </th>
              {isAdmin && (
                <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                  Assigned / Accepted
                </th>
              )}
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Date
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Status
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((t) => {
              const v = videosMap[t.videoId];
              const open = isTaskOpen(t);
              const role = getTaskRole(t);
              const canAccept = open && user?.role === role;
              const reworkNote =
                t.reworkRemark ||
                (t.status === 'Rework' ||
                t.isRework ||
                (t.stage === 'Checking' && v?.reworkHistory?.length && t.status !== 'Completed')
                  ? v?.lastReworkRemark || ''
                  : '');

              return (
                <tr key={t._id} className="hover:bg-[#fafcfb] border-b border-[#e4eae6] last:border-b-0">
                  <td className="py-3 px-3 whitespace-nowrap text-[13px]">
                    {onViewDetails ? (
                      <button
                        type="button"
                        onClick={() => onViewDetails(t.videoId)}
                        className="font-bold text-[#17231d] hover:text-[#16734c] hover:underline"
                      >
                        {t.videoId}
                      </button>
                    ) : (
                      <b>{t.videoId}</b>
                    )}
                    {v?.type === 'Child' && v.parentId && (
                      <div className="text-[11px] text-[#67766e]">Part of {v.parentId}</div>
                    )}
                  </td>
                  <td className="py-3 px-3 min-w-[170px] text-[13px]">
                    {v?.title || '—'}
                    {(v?.category || v?.language) && (
                      <div className="text-xs text-[#67766e] mt-0.5">
                        {[v.category, v.language].filter(Boolean).join(' · ')}
                      </div>
                    )}
                    {reworkNote && (
                      <div className="text-xs text-[#a23d38] mt-0.5 max-w-[340px]">
                        ↩ {reworkNote}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-[13px]">{t.stage}</td>
                  {isAdmin && (
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-[#67766e]">
                      {formatTaskAssigneeLabel(t, usersMap)}
                    </td>
                  )}
                  <td className="py-3 px-3 whitespace-nowrap text-xs text-[#67766e]">
                    {new Date(t.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-3">
                    <StatusPill
                      status={t.status}
                      openRole={open ? role : null}
                      isRework={t.isRework}
                    />
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                      {canAccept && (
                        <button
                          type="button"
                          disabled={acceptingTaskId === t._id}
                          onClick={() => onAcceptTask(t._id)}
                          className="rounded-[7px] bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-2.5 py-1.5 transition-colors"
                        >
                          {acceptingTaskId === t._id ? '...' : '✓ Accept'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenTask(t)}
                        className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                      >
                        {open && !canAccept ? 'View' : 'Open'}
                      </button>
                      {onViewDetails && (
                        <button
                          type="button"
                          onClick={() => onViewDetails(t.videoId)}
                          className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#47574e] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                        >
                          Details
                        </button>
                      )}
                    </div>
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
