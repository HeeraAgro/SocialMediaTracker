'use client';

import React, { useState } from 'react';
import StatusPill from '@/components/ui/StatusPill';
import EmptyState from '@/components/ui/EmptyState';
import PaginationBar from '@/components/ui/PaginationBar';
import { useAuth } from '@/context/AuthContext';
import { formatAssigneeLabel, getVideoOpenRole } from '@/lib/workflowUtils';
import { IUser, IVideo } from '@/types';

interface ChildVideosTableProps {
  videos: IVideo[];
  usersMap: Record<string, IUser>;
  onAcceptOpenVideo: (videoId: string) => void;
  onViewDetails: (videoId: string) => void;
  acceptingVideoId?: string | null;
  pageSize?: number;
}

export default function ChildVideosTable({
  videos,
  usersMap,
  onAcceptOpenVideo,
  onViewDetails,
  acceptingVideoId = null,
  pageSize = 10,
}: ChildVideosTableProps) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);

  if (!videos.length) {
    return <EmptyState title="No videos yet" description="Videos will appear here when submitted." />;
  }

  const totalPages = Math.max(1, Math.ceil(videos.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageItems = videos.slice(startIdx, startIdx + pageSize);

  return (
    <div>
      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {pageItems.map((v) => {
          const openRole = v.status === 'Open' ? getVideoOpenRole(v) : null;
          const canQuickAccept = v.status === 'Open' && user?.role === openRole;
          const acc = v.stageAcceptances?.[v.stage];

          return (
            <div
              key={v.videoId}
              className="rounded-xl border border-[#e4eae6] bg-[#fafcfb] p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(v.videoId)}
                      className="text-xs font-bold text-[#16734c] hover:underline"
                    >
                      {v.videoId}
                    </button>
                    <span className="rounded-md bg-[#eef2ef] px-2 py-0.5 text-[11px] font-semibold text-[#17231d]">
                      {v.stage}
                    </span>
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#17231d] mt-1 break-words">
                    {v.title}
                  </div>
                </div>
                <StatusPill status={v.status} openRole={openRole} isRework={v.isRework} />
              </div>

              <div className={`text-xs ${acc ? 'text-[#16734c] font-semibold' : 'text-[#67766e]'}`}>
                {formatAssigneeLabel(v, usersMap)}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canQuickAccept && (
                  <button
                    type="button"
                    disabled={acceptingVideoId === v.videoId}
                    onClick={() => onAcceptOpenVideo(v.videoId)}
                    className="flex-1 rounded-[7px] bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-3 py-1.5 transition-colors"
                  >
                    {acceptingVideoId === v.videoId ? '...' : '✓ Accept'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onViewDetails(v.videoId)}
                  className="flex-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-1.5 transition-colors"
                >
                  View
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
                Title
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Stage
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Status
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Assigned / Accepted
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((v) => {
              const openRole = v.status === 'Open' ? getVideoOpenRole(v) : null;
              const canQuickAccept = v.status === 'Open' && user?.role === openRole;
              const acc = v.stageAcceptances?.[v.stage];

              return (
                <tr key={v.videoId} className="hover:bg-[#fafcfb] border-b border-[#e4eae6] last:border-b-0">
                  <td className="py-3 px-3 whitespace-nowrap text-[13px]">
                    <b>{v.videoId}</b>
                  </td>
                  <td className="py-3 px-3 min-w-[170px] text-[13px]">{v.title}</td>
                  <td className="py-3 px-3 whitespace-nowrap text-[13px]">{v.stage}</td>
                  <td className="py-3 px-3">
                    <StatusPill status={v.status} openRole={openRole} isRework={v.isRework} />
                  </td>
                  <td
                    className={`py-3 px-3 text-xs ${
                      acc ? 'text-[#16734c] font-semibold' : 'text-[#67766e]'
                    }`}
                  >
                    {formatAssigneeLabel(v, usersMap)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                      {canQuickAccept && (
                        <button
                          type="button"
                          disabled={acceptingVideoId === v.videoId}
                          onClick={() => onAcceptOpenVideo(v.videoId)}
                          className="rounded-[7px] bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-2.5 py-1.5 transition-colors"
                        >
                          {acceptingVideoId === v.videoId ? '...' : '✓ Accept'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onViewDetails(v.videoId)}
                        className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                      >
                        View
                      </button>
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
        totalItems={videos.length}
        itemLabel="parts"
        onPageChange={setPage}
      />
    </div>
  );
}
