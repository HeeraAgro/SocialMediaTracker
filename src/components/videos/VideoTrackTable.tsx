'use client';

import React, { useState } from 'react';
import StatusPill from '@/components/ui/StatusPill';
import EmptyState from '@/components/ui/EmptyState';
import PaginationBar from '@/components/ui/PaginationBar';
import PipelineTracker from '@/components/videos/PipelineTracker';
import ChildPartRow from '@/components/videos/ChildPartRow';
import { useAuth } from '@/context/AuthContext';
import { getMainTrackingSummary, getVideoOpenRole } from '@/lib/workflowUtils';
import { ILog, IUser, IVideo } from '@/types';

interface VideoTrackTableProps {
  videos: IVideo[];
  videosMap: Record<string, IVideo>;
  usersMap: Record<string, IUser>;
  logs?: ILog[];
  onAcceptOpenVideo: (videoId: string) => void;
  onViewDetails: (videoId: string) => void;
  acceptingVideoId?: string | null;
  pageSize?: number;
}

export default function VideoTrackTable({
  videos,
  videosMap,
  usersMap,
  logs = [],
  onAcceptOpenVideo,
  onViewDetails,
  acceptingVideoId = null,
  pageSize = 10,
}: VideoTrackTableProps) {
  const { user } = useAuth();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);

  if (!videos.length) {
    return (
      <EmptyState
        title="No main videos yet"
        description="Videos will appear here when submitted by Shooting."
      />
    );
  }

  const totalPages = Math.max(1, Math.ceil(videos.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageItems = videos.slice(startIdx, startIdx + pageSize);

  const toggleExpand = (videoId: string) => {
    setExpandedIds((prev) => ({ ...prev, [videoId]: !prev[videoId] }));
  };

  return (
    <div>
      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-3">
        {pageItems.map((v) => {
          const creatorId = v.createdBy || v.shootingEmployee || '';
          const creator = creatorId ? usersMap[creatorId] : null;
          const sum = getMainTrackingSummary(v, videosMap);
          const children = sum.children;
          const hasChildren = children.length > 0;
          const isOpen = Boolean(expandedIds[v.videoId]);
          const curAcc = v.stageAcceptances?.[v.stage];
          const canQuickAccept = v.status === 'Open' && user?.role === getVideoOpenRole(v);
          const openRole =
            sum.displayStatus === 'Open'
              ? children.length
                ? 'Publisher'
                : getVideoOpenRole(v)
              : null;

          return (
            <div
              key={v.videoId}
              className="rounded-xl border border-[#e4eae6] bg-[#fafcfb] p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(v.videoId)}
                      className="text-[14px] font-bold text-[#16734c] hover:underline"
                    >
                      {v.videoId}
                    </button>
                    <StatusPill
                      status={sum.displayStatus}
                      openRole={openRole}
                      isRework={v.isRework}
                    />
                  </div>
                  <div className="text-[14px] font-semibold text-[#17231d] mt-1 break-words">
                    {v.title}
                  </div>
                  {(v.category || v.language) && (
                    <div className="text-xs text-[#67766e] mt-0.5">
                      {[v.category, v.language].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>

                {hasChildren && (
                  <button
                    type="button"
                    onClick={() => toggleExpand(v.videoId)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#eaf2ff] text-[#265796] px-2.5 py-1 text-[11px] font-semibold shrink-0"
                  >
                    {children.length} part{children.length > 1 ? 's' : ''} {isOpen ? '▾' : '▸'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-white rounded-lg border border-[#e4eae6] px-3 py-2">
                <div>
                  <span className="block text-[10.5px] text-[#67766e] uppercase font-semibold">
                    Created By
                  </span>
                  <b className="text-[#17231d]">{creator?.name || '—'}</b>
                </div>
                <div>
                  <span className="block text-[10.5px] text-[#67766e] uppercase font-semibold">
                    Current Stage
                  </span>
                  <b className="text-[#17231d]">{sum.displayStage}</b>
                  {curAcc && !children.length && (
                    <div className="text-[11px] text-[#16734c] font-semibold">
                      ✓ {curAcc.userName}
                    </div>
                  )}
                </div>
              </div>

              {sum.stageNote && <div className="text-xs text-[#4f6057]">{sum.stageNote}</div>}

              {v.lastReworkRemark &&
                (v.status === 'Rework' || v.isRework || v.stage === 'Checking') && (
                  <div className="text-xs text-[#a23d38] bg-[#fdebea] rounded-lg px-2.5 py-1.5">
                    ↩ {v.lastReworkRemark}
                  </div>
                )}

              <PipelineTracker video={v} videosMap={videosMap} usersMap={usersMap} logs={logs} />

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canQuickAccept && (
                  <button
                    type="button"
                    disabled={acceptingVideoId === v.videoId}
                    onClick={() => onAcceptOpenVideo(v.videoId)}
                    className="flex-1 rounded-[7px] bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-3 py-2 transition-colors"
                  >
                    {acceptingVideoId === v.videoId ? '...' : '✓ Accept'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onViewDetails(v.videoId)}
                  className="flex-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-2 transition-colors"
                >
                  Details
                </button>
              </div>

              {hasChildren && isOpen && (
                <div className="pt-2 border-t border-[#e4eae6] space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#67766e]">
                    Cut Parts ({children.length})
                  </div>
                  {children.map((ch) => (
                    <ChildPartRow
                      key={ch.videoId}
                      child={ch}
                      usersMap={usersMap}
                      onAcceptOpenVideo={onAcceptOpenVideo}
                      onViewDetails={onViewDetails}
                      acceptingVideoId={acceptingVideoId}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="w-9 text-center text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-1.5 border-b border-[#e4eae6]" />
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Video ID
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Title
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Created By
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Stage
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Status
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Parts
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((v) => {
              const creatorId = v.createdBy || v.shootingEmployee || '';
              const creator = creatorId ? usersMap[creatorId] : null;
              const sum = getMainTrackingSummary(v, videosMap);
              const children = sum.children;
              const hasChildren = children.length > 0;
              const isOpen = Boolean(expandedIds[v.videoId]);
              const curAcc = v.stageAcceptances?.[v.stage];
              const canQuickAccept = v.status === 'Open' && user?.role === getVideoOpenRole(v);
              const openRole =
                sum.displayStatus === 'Open'
                  ? children.length
                    ? 'Publisher'
                    : getVideoOpenRole(v)
                  : null;

              return (
                <React.Fragment key={v.videoId}>
                  <tr className="hover:bg-[#fafcfb]">
                    <td className="py-3 px-1.5 text-center align-middle">
                      <button
                        type="button"
                        onClick={() => hasChildren && toggleExpand(v.videoId)}
                        title="Show parts"
                        className={`rounded-md border px-1.5 py-0.5 text-xs transition-all ${
                          hasChildren ? '' : 'invisible pointer-events-none'
                        } ${
                          isOpen
                            ? 'rotate-90 text-[#16734c] border-[#a7d9bc] bg-white'
                            : 'text-[#67766e] border-[#e4eae6] bg-white'
                        }`}
                      >
                        ▶
                      </button>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap align-middle text-[13px]">
                      <b>{v.videoId}</b>
                    </td>

                    <td className="py-3 px-3 min-w-[170px] align-middle text-[13px]">
                      <b>{v.title}</b>
                      {(v.category || v.language) && (
                        <div className="text-xs text-[#67766e]">
                          {[v.category, v.language].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap align-middle text-[13px]">
                      <span>{creator?.name || '—'}</span>
                      {creator?.role && <div className="text-xs text-[#67766e]">{creator.role}</div>}
                    </td>

                    <td className="py-3 px-3 align-middle text-[13px]">
                      <b>{sum.displayStage}</b>
                      {curAcc && !children.length && (
                        <div className="text-xs text-[#16734c] font-semibold">
                          ✓ Accepted by {curAcc.userName}
                        </div>
                      )}
                      {v.lastReworkRemark &&
                        (v.status === 'Rework' || v.isRework || v.stage === 'Checking') && (
                          <div className="text-xs text-[#a23d38] max-w-[250px] whitespace-normal">
                            ↩ {v.lastReworkRemark}
                          </div>
                        )}
                      {sum.stageNote && (
                        <div className="text-xs text-[#67766e]">{sum.stageNote}</div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-middle">
                      <StatusPill
                        status={sum.displayStatus}
                        openRole={openRole}
                        isRework={v.isRework}
                      />
                    </td>

                    <td className="py-3 px-3 align-middle">
                      {hasChildren ? (
                        <button
                          type="button"
                          onClick={() => toggleExpand(v.videoId)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#eaf2ff] text-[#265796] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
                        >
                          {children.length} part{children.length > 1 ? 's' : ''} ▾
                        </button>
                      ) : (
                        <span className="text-xs text-[#67766e]">—</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right align-middle">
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
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>

                  <tr>
                    <td
                      colSpan={8}
                      className="bg-[#fafcfb] border-b border-[#e4eae6] pl-10 pr-3 pb-3 pt-0"
                    >
                      <PipelineTracker
                        video={v}
                        videosMap={videosMap}
                        usersMap={usersMap}
                        logs={logs}
                      />
                    </td>
                  </tr>

                  {hasChildren && isOpen && (
                    <tr>
                      <td colSpan={8} className="bg-[#f7faf8] border-b border-[#e4eae6] p-0">
                        <div className="py-3 pr-4 pl-10 sm:pl-12 grid gap-2">
                          <div className="text-xs font-semibold text-[#67766e]">
                            Cut Parts ({children.length})
                          </div>
                          {children.map((ch) => (
                            <ChildPartRow
                              key={ch.videoId}
                              child={ch}
                              usersMap={usersMap}
                              onAcceptOpenVideo={onAcceptOpenVideo}
                              onViewDetails={onViewDetails}
                              acceptingVideoId={acceptingVideoId}
                            />
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={safePage}
        pageSize={pageSize}
        totalItems={videos.length}
        itemLabel="videos"
        onPageChange={setPage}
      />
    </div>
  );
}
