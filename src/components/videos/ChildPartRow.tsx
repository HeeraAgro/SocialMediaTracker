'use client';

import React from 'react';
import StatusPill from '@/components/ui/StatusPill';
import { useAuth } from '@/context/AuthContext';
import { getVideoOpenRole } from '@/lib/workflowUtils';
import { IUser, IVideo } from '@/types';

interface ChildPartRowProps {
  child: IVideo;
  usersMap: Record<string, IUser>;
  onAcceptOpenVideo: (videoId: string) => void;
  onViewDetails: (videoId: string) => void;
  acceptingVideoId?: string | null;
}

export default function ChildPartRow({
  child,
  usersMap,
  onAcceptOpenVideo,
  onViewDetails,
  acceptingVideoId = null,
}: ChildPartRowProps) {
  const { user } = useAuth();
  const assignedUser = child.assignedTo ? usersMap[child.assignedTo] : null;
  const acc = child.stageAcceptances?.['Publishing'];
  const openRole = child.status === 'Open' ? getVideoOpenRole(child) : null;
  const canQuickAccept = child.status === 'Open' && user?.role === 'Publisher';
  const ownerText =
    child.status === 'Open'
      ? 'All Publishers (Open)'
      : acc
        ? `Accepted by ${acc.userName}`
        : assignedUser?.name || '—';

  const pubMeta = [
    child.channelName,
    child.publishDate ? `Pub: ${child.publishDate}` : '',
    child.scheduledDate ? `Sched: ${child.scheduledDate}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="rounded-lg border border-[#e4eae6] bg-white px-3.5 py-2.5 grid grid-cols-1 md:grid-cols-[1fr_auto] items-center gap-2.5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(child.videoId)}
            className="text-xs font-bold text-[#16734c] hover:underline shrink-0"
          >
            {child.videoId}
          </button>
          <span className="text-[13px] font-semibold text-[#17231d] break-words">
            {child.title}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#67766e] mt-0.5">
          <span className={acc ? 'text-[#16734c] font-semibold' : ''}>
            {acc ? `✓ ${ownerText}` : ownerText}
          </span>
          {pubMeta && <span>· {pubMeta}</span>}
        </div>
      </div>

      <div className="flex flex-wrap items-center md:justify-end gap-1.5 shrink-0">
        <span className="inline-flex items-center rounded-full bg-[#e8f5ee] text-[#155724] px-2 py-0.5 text-[10.5px] font-semibold">
          ✂ Cut
        </span>
        {child.thumbnailUrl ? (
          <span className="inline-flex items-center rounded-full bg-[#e8f5ee] text-[#155724] px-2 py-0.5 text-[10.5px] font-semibold">
            🖼 Thumb ✓
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-[#eef2ef] text-[#4f6057] px-2 py-0.5 text-[10.5px] font-semibold">
            🖼 No Thumb
          </span>
        )}
        <StatusPill status={child.status} openRole={openRole} isRework={child.isRework} />

        {canQuickAccept && (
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
  );
}
