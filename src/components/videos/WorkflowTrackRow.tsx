'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import StatusPill from '@/components/ui/StatusPill';
import PipelineTracker from '@/components/videos/PipelineTracker';
import { useAuth } from '@/context/AuthContext';
import { STAGES } from '@/lib/constants';
import {
  buildPipelineSteps,
  getMainTrackingSummary,
  getVideoOpenRole,
} from '@/lib/workflowUtils';
import { ILog, IUser, IVideo } from '@/types';

interface WorkflowTrackRowProps {
  video: IVideo;
  videosMap: Record<string, IVideo>;
  usersMap: Record<string, IUser>;
  logs: ILog[];
  onAcceptOpenVideo: (videoId: string) => void;
  onViewDetails: (videoId: string) => void;
  acceptingVideoId?: string | null;
  forceExpanded?: boolean;
  highlightQuery?: string;
}

function getHolderLabel(
  v: IVideo,
  usersMap: Record<string, IUser>,
  childrenCount: number,
  stageNote: string
): string {
  if (childrenCount > 0 && stageNote) {
    return stageNote;
  }
  if (v.status === 'Open') {
    return '';
  }
  const acc = v.stageAcceptances?.[v.stage];
  if (acc?.userName) {
    return `Accepted by ${acc.userName}`;
  }
  if (v.assignedTo && usersMap[v.assignedTo]?.name) {
    return `With ${usersMap[v.assignedTo].name}`;
  }
  return '';
}

function ChildPartTrackLine({
  child,
  videosMap,
  usersMap,
  logs,
  onAcceptOpenVideo,
  onViewDetails,
  acceptingVideoId,
  highlighted,
}: {
  child: IVideo;
  videosMap: Record<string, IVideo>;
  usersMap: Record<string, IUser>;
  logs: ILog[];
  onAcceptOpenVideo: (videoId: string) => void;
  onViewDetails: (videoId: string) => void;
  acceptingVideoId: string | null;
  highlighted: boolean;
}) {
  const { user } = useAuth();
  const openRole = child.status === 'Open' ? getVideoOpenRole(child) : null;
  const canAccept = child.status === 'Open' && user?.role === openRole;
  const holder = getHolderLabel(child, usersMap, 0, '');
  const steps = buildPipelineSteps(child, videosMap, usersMap, logs);

  return (
    <div
      className={`rounded-lg border px-3 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 ${
        highlighted
          ? 'border-[#16734c] bg-[#f3fbf6]'
          : 'border-[#e4eae6] bg-white'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => onViewDetails(child.videoId)}
          className="text-[13px] font-bold text-[#16734c] hover:underline shrink-0"
        >
          {child.videoId}
        </button>

        <span className="text-[13px] font-medium text-[#17231d] break-words">
          {child.title}
        </span>

        <span className="inline-flex items-center rounded-md bg-[#eef2ef] text-[#17231d] px-2 py-0.5 text-[11px] font-semibold shrink-0">
          Currently at: {child.stage}
        </span>

        <StatusPill
          status={child.status}
          openRole={openRole}
          isRework={child.isRework}
        />

        {holder && (
          <span className="text-xs text-[#4f6057] font-medium break-words">
            · {holder}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
        <div
          className="inline-flex items-center gap-1"
          title={steps.map((s) => `${s.stage}: ${s.state}`).join(' → ')}
        >
          {steps.map((s, idx) => {
            const dotCls =
              s.state === 'done'
                ? 'bg-[#16734c] text-white border-[#16734c]'
                : s.state === 'active'
                  ? 'bg-[#fff4dc] text-[#92610a] border-[#e4950a]'
                  : s.state === 'open'
                    ? 'bg-[#eaf2ff] text-[#28599a] border-[#28599a]'
                    : s.state === 'rework'
                      ? 'bg-[#fdebea] text-[#a23d38] border-[#a23d38]'
                      : 'bg-white text-[#9aa8a0] border-[#d5ded9]';
            const symbol =
              s.state === 'done'
                ? '✓'
                : s.state === 'active'
                  ? '●'
                  : s.state === 'open'
                    ? '⏳'
                    : s.state === 'rework'
                      ? '↩'
                      : '○';

            return (
              <React.Fragment key={s.stage}>
                <span
                  title={`${STAGES[idx]}: ${s.person || s.state}`}
                  className={`w-5 h-5 rounded-full border text-[10px] font-bold grid place-items-center ${dotCls}`}
                >
                  {symbol}
                </span>
                {idx < steps.length - 1 && (
                  <span
                    className={`w-2 sm:w-2.5 h-[2px] ${
                      s.state === 'done' ? 'bg-[#16734c]' : 'bg-[#dfe6e2]'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-1.5 shrink-0">
          {canAccept && (
            <button
              type="button"
              disabled={acceptingVideoId === child.videoId}
              onClick={() => onAcceptOpenVideo(child.videoId)}
              className="rounded-[7px] bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-2.5 py-1 transition-colors"
            >
              {acceptingVideoId === child.videoId ? '...' : '✓ Accept'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onViewDetails(child.videoId)}
            className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1 transition-colors"
          >
            View
          </button>
        </div>
      </div>
    </div>
  );
}

export default function WorkflowTrackRow({
  video,
  videosMap,
  usersMap,
  logs,
  onAcceptOpenVideo,
  onViewDetails,
  acceptingVideoId = null,
  forceExpanded = false,
  highlightQuery = '',
}: WorkflowTrackRowProps) {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(true);

  const isMain = video.type === 'Main';
  const sum = isMain ? getMainTrackingSummary(video, videosMap) : null;
  const children = sum ? sum.children : [];
  const hasChildren = children.length > 0;
  const isExpanded = forceExpanded || expanded;

  const currentStage = sum ? sum.displayStage : video.stage;
  const currentStatus = sum ? sum.displayStatus : video.status;
  const openRole =
    currentStatus === 'Open'
      ? hasChildren
        ? 'Publisher'
        : getVideoOpenRole(video)
      : null;
  const canQuickAccept =
    video.status === 'Open' && user?.role === getVideoOpenRole(video);
  const holderLabel = getHolderLabel(
    video,
    usersMap,
    children.length,
    sum?.stageNote || ''
  );

  const q = highlightQuery.trim().toLowerCase();

  return (
    <div className="bg-white border border-[#e4eae6] rounded-xl p-3.5 sm:p-4 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
      {/* Top strip: Video ID + Exact Current Stage/Holder + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[#edf2ef]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {hasChildren && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={isExpanded ? 'Collapse parts' : 'Expand parts'}
              className="w-6 h-6 rounded-md border border-[#dce5df] bg-[#f8faf9] hover:bg-[#eef2ef] text-[#4f6057] grid place-items-center transition-colors shrink-0"
            >
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onViewDetails(video.videoId)}
            className="text-[15px] font-bold text-[#17231d] hover:text-[#16734c] hover:underline tracking-tight shrink-0"
          >
            {video.videoId}
          </button>

          <span className="text-[14px] font-semibold text-[#314138] break-words">
            {video.title}
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold shrink-0 ${
              currentStatus === 'Rework'
                ? 'bg-[#fdebea] border-[#f0b9b6] text-[#a23d38]'
                : currentStage === 'Published'
                  ? 'bg-[#e8f5ee] border-[#a9dfc2] text-[#145638]'
                  : 'bg-[#eef7f2] border-[#b7dec7] text-[#145638]'
            }`}
          >
            <span className="text-[10px]">{currentStage === 'Published' ? '✓' : '●'}</span>
            <span>Currently at: {currentStage}</span>
          </span>

          <StatusPill
            status={currentStatus}
            openRole={openRole}
            isRework={video.isRework}
          />

          {holderLabel && (
            <span className="text-xs text-[#4f6057] font-medium break-words">
              · {holderLabel}
            </span>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto">
          {hasChildren && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="rounded-full bg-[#eaf2ff] text-[#265796] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#dce9ff] transition-colors"
            >
              {children.length} part{children.length > 1 ? 's' : ''}{' '}
              {isExpanded ? '▾' : '▸'}
            </button>
          )}

          {canQuickAccept && (
            <button
              type="button"
              disabled={acceptingVideoId === video.videoId}
              onClick={() => onAcceptOpenVideo(video.videoId)}
              className="rounded-[7px] bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-2.5 py-1.5 transition-colors"
            >
              {acceptingVideoId === video.videoId ? '...' : '✓ Accept'}
            </button>
          )}

          <button
            type="button"
            onClick={() => onViewDetails(video.videoId)}
            className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
          >
            View
          </button>
        </div>
      </div>

      {/* 6-Step Visual Pipeline Tracking */}
      <div className="pt-2.5">
        <PipelineTracker
          video={video}
          videosMap={videosMap}
          usersMap={usersMap}
          logs={logs}
        />
      </div>

      {/* Child Part Video IDs & Individual Tracking */}
      {hasChildren && isExpanded && (
        <div className="mt-3 pt-3 border-t border-[#edf2ef] bg-[#f8faf9] -mx-3.5 sm:-mx-4 -mb-3.5 sm:-mb-4 px-3.5 sm:px-4 py-3 rounded-b-xl space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#67766e]">
            Cut Parts Tracking ({children.length})
          </div>
          {children.map((ch) => (
            <ChildPartTrackLine
              key={ch.videoId}
              child={ch}
              videosMap={videosMap}
              usersMap={usersMap}
              logs={logs}
              onAcceptOpenVideo={onAcceptOpenVideo}
              onViewDetails={onViewDetails}
              acceptingVideoId={acceptingVideoId}
              highlighted={Boolean(q && ch.videoId.toLowerCase().includes(q))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
