'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Modal from '@/components/ui/Modal';
import StatusPill from '@/components/ui/StatusPill';
import PathOrLink from '@/components/ui/PathOrLink';
import PipelineTracker from '@/components/videos/PipelineTracker';
import ChildPartRow from '@/components/videos/ChildPartRow';
import StageAcceptancesBox from '@/components/videos/StageAcceptancesBox';
import ReworkRemarksBox from '@/components/videos/ReworkRemarksBox';
import api, { apiFetcher, extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { roleLabelPlural } from '@/lib/constants';
import {
  buildUsersMap,
  formatAssigneeLabel,
  formatDateOnly,
  formatDateTime,
  getMainTrackingSummary,
  getVideoOpenRole,
} from '@/lib/workflowUtils';
import { ILog, ITask, IUser, IVideo } from '@/types';

interface VideoDetailsPayload {
  video: IVideo;
  parent: IVideo | null;
  children: IVideo[];
  myActiveTask: ITask | null;
  users: IUser[];
  logs: ILog[];
}

interface VideoDetailsModalProps {
  videoId: string | null;
  initialVideosMap?: Record<string, IVideo>;
  initialUsers?: IUser[];
  initialTasks?: ITask[];
  onClose: () => void;
  onSelectVideo: (videoId: string) => void;
  onOpenTask: (taskId: string, task?: ITask, video?: IVideo) => void;
  onMutated: () => Promise<void> | void;
}

export default function VideoDetailsModal({
  videoId,
  initialVideosMap,
  initialUsers,
  initialTasks,
  onClose,
  onSelectVideo,
  onOpenTask,
  onMutated,
}: VideoDetailsModalProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [acceptingVideoId, setAcceptingVideoId] = useState<string | null>(null);

  const cachedVideo = videoId ? initialVideosMap?.[videoId] : undefined;
  const hasAllParts = Boolean(
    cachedVideo && (cachedVideo.parts || []).every((pid) => Boolean(initialVideosMap?.[pid]))
  );
  const hasParent = Boolean(
    !cachedVideo ||
      cachedVideo.type !== 'Child' ||
      !cachedVideo.parentId ||
      initialVideosMap?.[cachedVideo.parentId]
  );
  const needsTaskLookup = Boolean(
    cachedVideo &&
      user &&
      user.role !== 'Admin' &&
      user.role !== 'Shooting' &&
      cachedVideo.assignedTo === user._id &&
      !initialTasks
  );
  const shouldFetch = Boolean(
    videoId &&
      (!cachedVideo || !hasAllParts || !hasParent || !initialUsers?.length || needsTaskLookup)
  );

  const { data, isLoading } = useQuery<VideoDetailsPayload>({
    queryKey: queryKeys.videoDetails(videoId || ''),
    queryFn: ({ signal }) =>
      apiFetcher<VideoDetailsPayload>(`/api/videos/${encodeURIComponent(videoId!)}/details`, signal),
    enabled: Boolean(shouldFetch && videoId),
  });

  const handleAcceptOpenVideo = async (targetVideoId: string) => {
    if (acceptingVideoId) return;
    setAcceptingVideoId(targetVideoId);
    try {
      const res = await api.post<{ task: ITask; video: IVideo }>(
        `/api/tasks/accept-video/${encodeURIComponent(targetVideoId)}`
      );
      showToast(`Accepted ${res.data.video.videoId} for ${res.data.task.stage}`);
      onClose();
      onOpenTask(res.data.task._id, res.data.task, res.data.video);
      void onMutated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not accept task'), 'error');
      void onMutated();
    } finally {
      setAcceptingVideoId(null);
    }
  };

  if (!videoId) return null;

  const video = data?.video || cachedVideo;
  const users = data?.users || initialUsers || [];
  const usersMap = buildUsersMap(users);
  const videosMap: Record<string, IVideo> = { ...(initialVideosMap || {}) };
  if (data?.video) videosMap[data.video.videoId] = data.video;
  if (data?.parent) videosMap[data.parent.videoId] = data.parent;
  for (const ch of data?.children || []) videosMap[ch.videoId] = ch;

  const localActiveTask =
    initialTasks?.find(
      (t) =>
        t.videoId === videoId &&
        t.assignedTo === user?._id &&
        t.status !== 'Completed' &&
        !(t.stage === 'Checking' && t.status === 'Rework')
    ) || null;
  const myActiveTask = data?.myActiveTask || localActiveTask;

  const mainSum = video && video.type === 'Main' ? getMainTrackingSummary(video, videosMap) : null;
  const children = mainSum ? mainSum.children : data?.children || [];
  const creator = video ? usersMap[video.createdBy || video.shootingEmployee || ''] : null;
  const effStage = mainSum ? mainSum.displayStage : video?.stage || '';
  const effStatus = mainSum ? mainSum.displayStatus : video?.status || '';
  const openRole =
    video && effStatus === 'Open'
      ? children.length
        ? 'Publisher'
        : getVideoOpenRole(video)
      : null;
  const canAcceptOpen =
    Boolean(video) && video?.status === 'Open' && user?.role === getVideoOpenRole(video!);

  const hasDetailRows = Boolean(
    video &&
      ((video.type === 'Child' && video.parentId) ||
        video.fileUrl ||
        (video.outputUrl && video.type === 'Main') ||
        video.thumbnailUrl ||
        video.youtubeUrl ||
        video.remarks)
  );

  return (
    <Modal open={Boolean(videoId)} onClose={onClose} maxWidthClass="max-w-[760px]">
      {isLoading || !video ? (
        <div className="py-10 text-center text-sm text-[#67766e]">Loading video details...</div>
      ) : (
        <div className="space-y-4">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-[#edf2ef]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[18px] font-bold text-[#16734c] tracking-tight">
                  {video.videoId}
                </span>
                <span className="inline-flex items-center rounded-md bg-[#eef2ef] text-[#47574e] px-2 py-0.5 text-[11px] font-semibold">
                  {video.type === 'Child' && video.parentId
                    ? `Child of ${video.parentId}`
                    : `${video.type} Video`}
                </span>
              </div>
              <h3 className="text-[16px] font-bold text-[#17231d] mt-1 break-words">
                {video.title}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="inline-flex items-center rounded-md bg-[#eef7f2] border border-[#b7dec7] text-[#145638] px-2.5 py-1 text-xs font-semibold">
                Stage: {effStage}
              </span>
              <StatusPill status={effStatus} openRole={openRole} isRework={video.isRework} />
            </div>
          </div>

          {/* Aligned Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
              <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                {video.type === 'Main' ? 'Shooted / Created By' : 'Created By'}
              </small>
              <b className="block text-[13px] text-[#17231d] mt-1">
                {creator?.name || '—'}
                {creator?.employeeId ? ` (${creator.employeeId})` : ''}
              </b>
            </div>

            <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
              <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                Assigned / Accepted
              </small>
              <b className="block text-[13px] text-[#17231d] mt-1 break-words">
                {formatAssigneeLabel(video, usersMap)}
              </b>
            </div>

            <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
              <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                {video.shootDate ? 'Shooting Date' : 'Submitted On'}
              </small>
              <b className="block text-[13px] text-[#17231d] mt-1">
                {video.shootDate
                  ? formatDateOnly(video.shootDate)
                  : formatDateTime(video.createdAt)}
              </b>
            </div>

            {video.shootDate && (
              <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
                <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                  Submitted Date &amp; Time
                </small>
                <b className="block text-[13px] text-[#17231d] mt-1">
                  {formatDateTime(video.createdAt)}
                </b>
              </div>
            )}

            {video.category && (
              <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
                <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                  Category
                </small>
                <b className="block text-[13px] text-[#17231d] mt-1">{video.category}</b>
              </div>
            )}

            {video.language && (
              <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
                <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                  Language
                </small>
                <b className="block text-[13px] text-[#17231d] mt-1">{video.language}</b>
              </div>
            )}

            {video.duration && (
              <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
                <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                  Duration
                </small>
                <b className="block text-[13px] text-[#17231d] mt-1">{video.duration}</b>
              </div>
            )}

            {video.channelName && (
              <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
                <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                  Channel Name
                </small>
                <b className="block text-[13px] text-[#17231d] mt-1">{video.channelName}</b>
              </div>
            )}

            {video.publishDate && (
              <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
                <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                  Date of Publish
                </small>
                <b className="block text-[13px] text-[#17231d] mt-1">
                  {formatDateOnly(video.publishDate)}
                </b>
              </div>
            )}

            {video.scheduledDate && (
              <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
                <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                  Scheduled Date
                </small>
                <b className="block text-[13px] text-[#17231d] mt-1">
                  {formatDateOnly(video.scheduledDate)}
                </b>
              </div>
            )}

            {video.publishedAt && (
              <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] px-3 py-2.5 flex flex-col justify-between min-h-[58px]">
                <small className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e]">
                  Published At
                </small>
                <b className="block text-[13px] text-[#17231d] mt-1">
                  {formatDateTime(video.publishedAt)}
                </b>
              </div>
            )}
          </div>

          {canAcceptOpen && (
            <div className="rounded-[10px] bg-[#eef5ff] border border-[#bdd4fb] p-3.5">
              <b className="text-[13.5px]">
                🌐 Forwarded to All {roleLabelPlural(getVideoOpenRole(video))}
              </b>
              <p className="text-xs text-[#67766e] mt-1">
                Accept this video for <b>{video.stage}</b> to start working on it.
              </p>
              <button
                type="button"
                disabled={acceptingVideoId === video.videoId}
                onClick={() => handleAcceptOpenVideo(video.videoId)}
                className="mt-2.5 rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-3.5 py-2 transition-colors"
              >
                {acceptingVideoId === video.videoId
                  ? 'Accepting...'
                  : `✅ Accept for ${video.stage}`}
              </button>
            </div>
          )}

          {myActiveTask && (
            <div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTask(myActiveTask._id, myActiveTask, video);
                }}
                className="rounded-[7px] bg-[#16734c] hover:bg-[#105d3c] text-white font-semibold text-xs px-3 py-1.5 transition-colors"
              >
                Open My {myActiveTask.stage} Task ➜
              </button>
            </div>
          )}

          <StageAcceptancesBox video={video} videosMap={videosMap} />
          <ReworkRemarksBox video={video} videosMap={videosMap} usersMap={usersMap} />

          {/* Clean 2-column Aligned Files, Links & Remarks */}
          {hasDetailRows && (
            <dl className="rounded-[10px] bg-[#f8faf9] border border-[#e4eae6] divide-y divide-[#e8eeea] text-[13px]">
              {video.type === 'Child' && video.parentId && (
                <div className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-center">
                  <dt className="text-xs font-semibold text-[#4f6057]">Parent Video</dt>
                  <dd className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectVideo(video.parentId!)}
                      className="rounded-md bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] px-2.5 py-1 text-xs font-semibold text-[#16734c]"
                    >
                      ↑ {video.parentId}
                    </button>
                  </dd>
                </div>
              )}
              {video.fileUrl && (
                <div className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Source File</dt>
                  <dd className="min-w-0 break-all">
                    <PathOrLink value={video.fileUrl} linkText="▶ Open link" />
                  </dd>
                </div>
              )}
              {video.outputUrl && video.type === 'Main' && (
                <div className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Path of Video / Output</dt>
                  <dd className="min-w-0 break-all">
                    <PathOrLink value={video.outputUrl} linkText="▶ Open output" />
                  </dd>
                </div>
              )}
              {video.thumbnailUrl && (
                <div className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Thumbnail</dt>
                  <dd className="min-w-0 break-all">
                    <PathOrLink value={video.thumbnailUrl} linkText="Open thumbnail" />
                  </dd>
                </div>
              )}
              {video.youtubeUrl && (
                <div className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Publish Link</dt>
                  <dd className="min-w-0 break-all">
                    <PathOrLink value={video.youtubeUrl} linkText="▶ Open publish link" />
                  </dd>
                </div>
              )}
              {video.remarks && (
                <div className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Remarks</dt>
                  <dd className="min-w-0 text-[#17231d] break-words">{video.remarks}</dd>
                </div>
              )}
            </dl>
          )}

          {/* Pipeline Tracking */}
          <div>
            <div className="text-[13px] font-bold text-[#17231d] mb-2">📍 Pipeline Tracking</div>
            <div className="rounded-[10px] border border-[#e4eae6] bg-[#fafcfb] px-3 py-2.5">
              <PipelineTracker
                video={video}
                videosMap={videosMap}
                usersMap={usersMap}
                logs={data?.logs || []}
              />
            </div>
          </div>

          {/* Child Parts */}
          {children.length > 0 && (
            <div>
              <div className="text-[13px] font-bold text-[#17231d] mb-2">
                ✂ Child Parts ({children.length})
              </div>
              <div className="grid gap-2">
                {children.map((ch) => (
                  <ChildPartRow
                    key={ch.videoId}
                    child={ch}
                    usersMap={usersMap}
                    onAcceptOpenVideo={handleAcceptOpenVideo}
                    onViewDetails={onSelectVideo}
                    acceptingVideoId={acceptingVideoId}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Activity Log */}
          <div>
            <div className="text-[13px] font-bold text-[#17231d] mb-2">🕐 Activity Log</div>
            {video.history?.length ? (
              <div className="grid gap-2">
                {video.history.map((h, idx) => (
                  <div
                    key={idx}
                    className="rounded-[9px] border border-[#e4eae6] bg-white px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 text-[13px]"
                  >
                    <div className="min-w-0">
                      <b className="block text-[#17231d]">{h.action}</b>
                      {h.detail && (
                        <div className="text-xs text-[#4e5d54] mt-0.5 break-words">{h.detail}</div>
                      )}
                    </div>
                    <div className="text-left sm:text-right text-xs text-[#67766e] whitespace-nowrap shrink-0">
                      <div className="font-medium text-[#314138]">
                        {h.userName || usersMap[h.userId]?.name || 'System'}
                      </div>
                      {h.at && <div className="text-[11px]">{formatDateTime(h.at)}</div>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#67766e]">No history recorded.</p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
