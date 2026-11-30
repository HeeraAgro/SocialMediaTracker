'use client';

import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import PaginationBar from '@/components/ui/PaginationBar';
import WorkflowTrackRow from '@/components/videos/WorkflowTrackRow';
import VideoDetailsModal from '@/components/videos/VideoDetailsModal';
import TaskModal from '@/components/tasks/TaskModal';
import { useVideos } from '@/hooks/useVideos';
import { useToast } from '@/context/ToastContext';
import api, { extractErrorMessage } from '@/lib/api';
import { STAGES } from '@/lib/constants';
import { buildUsersMap, getMainTrackingSummary } from '@/lib/workflowUtils';
import { ITask, IVideo, Stage } from '@/types';

const PAGE_SIZE = 10;

export default function WorkflowBoardPage() {
  const { showToast } = useToast();
  const { data, isLoading, error, mutate } = useVideos('board');

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'' | Stage>('');
  const [page, setPage] = useState(1);
  const [detailsVideoId, setDetailsVideoId] = useState<string | null>(null);
  const [activeTaskState, setActiveTaskState] = useState<{
    taskId: string;
    task?: ITask;
    video?: IVideo;
  } | null>(null);
  const [acceptingVideoId, setAcceptingVideoId] = useState<string | null>(null);

  const usersMap = useMemo(() => buildUsersMap(data?.users || []), [data?.users]);
  const videosMap = useMemo(() => data?.videosMap || {}, [data?.videosMap]);

  const { trackedVideos, stageCounts } = useMemo(() => {
    const all = data?.videos || [];
    const mainVideos = all.filter((v) => v.type === 'Main');
    const groupedChildIds = new Set<string>(
      mainVideos.flatMap((v) => v.parts || [])
    );
    const orphanChildren = all.filter(
      (v) => v.type === 'Child' && !groupedChildIds.has(v.videoId)
    );
    const baseList = [...mainVideos, ...orphanChildren];

    const counts = {} as Record<Stage, number>;
    for (const s of STAGES) counts[s] = 0;

    for (const v of baseList) {
      const effStage =
        v.type === 'Main' ? getMainTrackingSummary(v, videosMap).displayStage : v.stage;
      counts[effStage] = (counts[effStage] || 0) + 1;
    }

    // Active/in-pipeline videos first, Published videos below, newest first in each group
    const sorted = baseList.slice().sort((a, b) => {
      const aStage = a.type === 'Main' ? getMainTrackingSummary(a, videosMap).displayStage : a.stage;
      const bStage = b.type === 'Main' ? getMainTrackingSummary(b, videosMap).displayStage : b.stage;
      const aPub = aStage === 'Published' ? 1 : 0;
      const bPub = bStage === 'Published' ? 1 : 0;
      if (aPub !== bPub) return aPub - bPub;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return { trackedVideos: sorted, stageCounts: counts };
  }, [data?.videos, videosMap]);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trackedVideos.filter((v) => {
      const children =
        v.type === 'Main'
          ? (v.parts || []).map((pid) => videosMap[pid]).filter(Boolean)
          : [];
      const effStage =
        v.type === 'Main' ? getMainTrackingSummary(v, videosMap).displayStage : v.stage;

      if (stageFilter) {
        const matchesMain = effStage === stageFilter;
        const matchesChild = children.some((ch) => ch.stage === stageFilter);
        if (!matchesMain && !matchesChild) return false;
      }

      if (q) {
        const mainHolder = v.assignedTo ? usersMap[v.assignedTo]?.name || '' : '';
        const childHit = children.some((ch) => {
          const chHolder = ch.assignedTo ? usersMap[ch.assignedTo]?.name || '' : '';
          return (
            ch.videoId.toLowerCase().includes(q) ||
            (ch.title || '').toLowerCase().includes(q) ||
            chHolder.toLowerCase().includes(q)
          );
        });
        const mainHit =
          v.videoId.toLowerCase().includes(q) ||
          (v.title || '').toLowerCase().includes(q) ||
          mainHolder.toLowerCase().includes(q);
        if (!mainHit && !childHit) return false;
      }

      return true;
    });
  }, [trackedVideos, stageFilter, search, videosMap, usersMap]);

  const handleAcceptOpenVideo = async (videoId: string) => {
    if (acceptingVideoId) return;
    setAcceptingVideoId(videoId);
    try {
      const res = await api.post<{ task: ITask; video: IVideo }>(
        `/api/tasks/accept-video/${encodeURIComponent(videoId)}`
      );
      showToast(`Accepted ${res.data.video.videoId} for ${res.data.task.stage}`);
      setActiveTaskState({
        taskId: res.data.task._id,
        task: res.data.task,
        video: res.data.video,
      });
      void mutate();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not accept video'), 'error');
      void mutate();
    } finally {
      setAcceptingVideoId(null);
    }
  };

  if (isLoading && !data) {
    return <div className="py-16 text-center text-sm text-[#67766e]">Loading workflow tracking...</div>;
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-center text-sm text-[#a23d38]">
        Unable to load workflow board.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[21px] font-bold text-[#17231d]">Video Tracking</h2>
        <p className="text-[13px] text-[#67766e]">
          Track every video and see exactly where it is currently in the workflow.
        </p>
      </div>

      {/* Search by Video ID & Current Stage Filter Pills */}
      <div className="bg-white border border-[#e4eae6] rounded-xl p-4 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative w-full sm:flex-1 sm:max-w-[380px]">
            <Search className="w-4 h-4 text-[#67766e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Video ID, title, or person..."
              className="w-full rounded-lg border border-[#d9e3dd] bg-white pl-9 pr-8 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#67766e] hover:text-[#17231d]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {(search || stageFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStageFilter('');
                setPage(1);
              }}
              className="rounded-lg border border-[#e4eae6] bg-[#f8faf9] hover:bg-[#eef2ef] text-[#47574e] px-3 py-2 text-xs font-semibold transition-colors"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setStageFilter('');
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
              stageFilter === ''
                ? 'bg-[#16734c] text-white border-[#16734c]'
                : 'bg-[#f8faf9] text-[#47574e] border-[#dce5df] hover:bg-[#eef2ef]'
            }`}
          >
            <span>All</span>
            <span className="opacity-85">({trackedVideos.length})</span>
          </button>

          {STAGES.map((stage) => {
            const active = stageFilter === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => {
                  setStageFilter((prev) => (prev === stage ? '' : stage));
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#16734c] text-white border-[#16734c]'
                    : 'bg-[#f8faf9] text-[#17231d] border-[#dce5df] hover:bg-[#eef7f2] hover:border-[#9ccdb3]'
                }`}
              >
                <span>{stage}</span>
                <span className={active ? 'text-white/85' : 'text-[#67766e]'}>
                  ({stageCounts[stage] || 0})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Video ID Tracking Rows */}
      {filteredVideos.length === 0 ? (
        <div className="bg-white border border-[#e4eae6] rounded-xl p-6 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
          <EmptyState
            title={
              search || stageFilter
                ? 'No matching Video IDs found.'
                : 'No videos in the workflow yet.'
            }
            description={
              search || stageFilter
                ? 'Try clearing your search or stage filter.'
                : 'Videos added by Shooting will be tracked here.'
            }
          />
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {(() => {
              const totalPages = Math.max(1, Math.ceil(filteredVideos.length / PAGE_SIZE));
              const safePage = Math.min(page, totalPages);
              const startIdx = (safePage - 1) * PAGE_SIZE;
              return filteredVideos.slice(startIdx, startIdx + PAGE_SIZE).map((v) => (
                <WorkflowTrackRow
                  key={v.videoId}
                  video={v}
                  videosMap={videosMap}
                  usersMap={usersMap}
                  logs={data.logs}
                  onAcceptOpenVideo={handleAcceptOpenVideo}
                  onViewDetails={(vid) => setDetailsVideoId(vid)}
                  acceptingVideoId={acceptingVideoId}
                  forceExpanded={Boolean(search.trim() || stageFilter)}
                  highlightQuery={search}
                />
              ));
            })()}
          </div>
          <div className="bg-white border border-[#e4eae6] rounded-xl px-4 pb-3 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
            <PaginationBar
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={filteredVideos.length}
              itemLabel="videos"
              onPageChange={setPage}
            />
          </div>
        </>
      )}

      <VideoDetailsModal
        videoId={detailsVideoId}
        initialVideosMap={videosMap}
        initialUsers={data.users}
        onClose={() => setDetailsVideoId(null)}
        onSelectVideo={(vid) => setDetailsVideoId(vid)}
        onOpenTask={(tid, task, video) =>
          setActiveTaskState({ taskId: tid, task, video })
        }
        onMutated={async () => {
          await mutate();
        }}
      />

      <TaskModal
        taskId={activeTaskState?.taskId || null}
        initialTask={activeTaskState?.task}
        initialVideo={activeTaskState?.video}
        initialVideosMap={videosMap}
        initialUsers={data.users}
        onClose={() => setActiveTaskState(null)}
        onMutated={async () => {
          await mutate();
        }}
      />
    </div>
  );
}
