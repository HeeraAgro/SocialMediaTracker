'use client';

import React, { useMemo, useState } from 'react';
import VideoTrackTable from '@/components/videos/VideoTrackTable';
import ChildVideosTable from '@/components/videos/ChildVideosTable';
import VideoFilterBar from '@/components/videos/VideoFilterBar';
import NewVideoModal from '@/components/videos/NewVideoModal';
import VideoDetailsModal from '@/components/videos/VideoDetailsModal';
import TaskModal from '@/components/tasks/TaskModal';
import { useVideos } from '@/hooks/useVideos';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import api, { extractErrorMessage } from '@/lib/api';
import {
  buildUsersMap,
  INITIAL_VIDEO_FILTERS,
  matchesVideoFilters,
  VideoFilterState,
} from '@/lib/workflowUtils';
import { ITask, IVideo } from '@/types';

export default function AllVideosPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, isLoading, error, mutate } = useVideos('all');

  const [filters, setFilters] = useState<VideoFilterState>(INITIAL_VIDEO_FILTERS);
  const [newVideoOpen, setNewVideoOpen] = useState(false);
  const [detailsVideoId, setDetailsVideoId] = useState<string | null>(null);
  const [activeTaskState, setActiveTaskState] = useState<{
    taskId: string;
    task?: ITask;
    video?: IVideo;
  } | null>(null);
  const [acceptingVideoId, setAcceptingVideoId] = useState<string | null>(null);

  const usersMap = useMemo(() => buildUsersMap(data?.users || []), [data?.users]);
  const videosMap = useMemo(() => data?.videosMap || {}, [data?.videosMap]);

  const { categories, languages } = useMemo(() => {
    const catSet = new Set<string>();
    const langSet = new Set<string>();
    for (const v of data?.videos || []) {
      if (v.category) catSet.add(v.category);
      if (v.language) langSet.add(v.language);
    }
    return {
      categories: Array.from(catSet).sort((a, b) => a.localeCompare(b)),
      languages: Array.from(langSet).sort((a, b) => a.localeCompare(b)),
    };
  }, [data?.videos]);

  const { filteredMain, filteredChild } = useMemo(() => {
    const sorted = (data?.videos || [])
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const mainList: IVideo[] = [];
    const childList: IVideo[] = [];

    for (const v of sorted) {
      if (!matchesVideoFilters(v, filters, videosMap, usersMap)) continue;
      if (v.type === 'Main') mainList.push(v);
      else childList.push(v);
    }

    return { filteredMain: mainList, filteredChild: childList };
  }, [data?.videos, filters, videosMap, usersMap]);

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
    return <div className="py-16 text-center text-sm text-[#67766e]">Loading videos...</div>;
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-center text-sm text-[#a23d38]">
        Unable to load videos.
      </div>
    );
  }

  const showMainSection = filters.type !== 'Child';
  const showChildSection = filters.type !== 'Main' && filteredChild.length > 0;
  const totalMatched =
    (showMainSection ? filteredMain.length : 0) + (filters.type !== 'Main' ? filteredChild.length : 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[21px] font-bold text-[#17231d]">All Videos</h2>
          <p className="text-[13px] text-[#67766e]">
            Browse all main videos and cut parts, and filter by Video ID, date range, stage, status,
            category, language, or creator.
          </p>
        </div>

        {user?.role === 'Shooting' && (
          <button
            type="button"
            onClick={() => setNewVideoOpen(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-lg bg-[#16734c] hover:bg-[#105d3c] text-white font-semibold text-[13px] px-4 py-2.5 transition-colors"
          >
            ＋ Add New Video
          </button>
        )}
      </div>

      {/* Comprehensive Search & Filter Bar */}
      <div className="bg-white border border-[#e4eae6] rounded-xl p-4 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
        <VideoFilterBar
          filters={filters}
          onChange={setFilters}
          users={data.users}
          categories={categories}
          languages={languages}
          showTypeFilter
          showStatusFilter
          matchCount={totalMatched}
        />
      </div>

      {showMainSection && (
        <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[15px] font-bold text-[#17231d]">Main Videos</h3>
            <span className="inline-flex items-center rounded-full bg-[#eef2ef] text-[#4f6057] px-2.5 py-0.5 text-[11px] font-semibold">
              {filteredMain.length}
            </span>
          </div>
          <VideoTrackTable
            videos={filteredMain}
            videosMap={videosMap}
            usersMap={usersMap}
            logs={data.logs}
            onAcceptOpenVideo={handleAcceptOpenVideo}
            onViewDetails={(vid) => setDetailsVideoId(vid)}
            acceptingVideoId={acceptingVideoId}
          />
        </div>
      )}

      {(showChildSection || filters.type === 'Child') && (
        <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-[15px] font-bold text-[#17231d]">Child Part Videos</h3>
            <span className="inline-flex items-center rounded-full bg-[#eaf2ff] text-[#265796] px-2.5 py-0.5 text-[11px] font-semibold">
              {filteredChild.length}
            </span>
          </div>
          <p className="text-xs text-[#67766e] mb-3.5">Individual parts created during cutting.</p>
          <ChildVideosTable
            videos={filteredChild}
            usersMap={usersMap}
            onAcceptOpenVideo={handleAcceptOpenVideo}
            onViewDetails={(vid) => setDetailsVideoId(vid)}
            acceptingVideoId={acceptingVideoId}
          />
        </div>
      )}

      <NewVideoModal
        open={newVideoOpen}
        onClose={() => setNewVideoOpen(false)}
        users={data.users}
        onCreated={async () => {
          await mutate();
        }}
      />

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
