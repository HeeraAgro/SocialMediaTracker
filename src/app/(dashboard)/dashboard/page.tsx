'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Columns3, Users } from 'lucide-react';
import StatsCard from '@/components/dashboard/StatsCard';
import EmptyState from '@/components/ui/EmptyState';
import VideoTrackTable from '@/components/videos/VideoTrackTable';
import VideoFilterBar from '@/components/videos/VideoFilterBar';
import TaskTable from '@/components/tasks/TaskTable';
import AcceptedPoolTable from '@/components/tasks/AcceptedPoolTable';
import VideoAuditPanel from '@/components/admin/VideoAuditPanel';
import NewVideoModal from '@/components/videos/NewVideoModal';
import VideoDetailsModal from '@/components/videos/VideoDetailsModal';
import TaskModal from '@/components/tasks/TaskModal';
import { useDashboard } from '@/hooks/useDashboard';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import api, { extractErrorMessage } from '@/lib/api';
import { roleLabelPlural, STAGES } from '@/lib/constants';
import {
  buildUsersMap,
  getMainTrackingSummary,
  getPresetDateRange,
  getVideoShootYmd,
  INITIAL_VIDEO_FILTERS,
  matchesVideoFilters,
  VideoFilterState,
} from '@/lib/workflowUtils';
import { ITask, IVideo } from '@/types';

const SHOOTING_DEFAULT_FILTERS: VideoFilterState = {
  ...INITIAL_VIDEO_FILTERS,
  datePreset: 'today',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, isLoading, error, mutate } = useDashboard();

  const [newVideoOpen, setNewVideoOpen] = useState(false);
  const [detailsVideoId, setDetailsVideoId] = useState<string | null>(null);
  const [activeTaskState, setActiveTaskState] = useState<{
    taskId: string;
    task?: ITask;
    video?: IVideo;
  } | null>(null);
  const [acceptingTaskId, setAcceptingTaskId] = useState<string | null>(null);
  const [acceptingVideoId, setAcceptingVideoId] = useState<string | null>(null);
  const [shootingFilters, setShootingFilters] = useState<VideoFilterState>(
    SHOOTING_DEFAULT_FILTERS
  );

  const isAdmin = user?.role === 'Admin';
  const isShooting = user?.role === 'Shooting';

  const usersMap = useMemo(() => buildUsersMap(data?.users || []), [data?.users]);

  const { shootingCategories, shootingLanguages, shootingStats, filteredShootingVideos } =
    useMemo(() => {
      const vids = data?.recentMainVideos || [];
      const vMap = data?.videosMap || {};
      const todayYmd = getPresetDateRange('today').from;
      const catSet = new Set<string>();
      const langSet = new Set<string>();

      let todayCount = 0;
      let publishedCount = 0;

      for (const v of vids) {
        if (v.category) catSet.add(v.category);
        if (v.language) langSet.add(v.language);
        if (getVideoShootYmd(v) === todayYmd) todayCount++;
        if (getMainTrackingSummary(v, vMap).displayStage === 'Published') publishedCount++;
      }

      const filtered = vids.filter((v) =>
        matchesVideoFilters(v, shootingFilters, vMap, usersMap)
      );

      return {
        shootingCategories: Array.from(catSet).sort((a, b) => a.localeCompare(b)),
        shootingLanguages: Array.from(langSet).sort((a, b) => a.localeCompare(b)),
        shootingStats: {
          todayCount,
          totalCount: vids.length,
          publishedCount,
          inPipelineCount: vids.length - publishedCount,
        },
        filteredShootingVideos: filtered,
      };
    }, [data?.recentMainVideos, data?.videosMap, shootingFilters, usersMap]);

  const handleAcceptTask = async (taskId: string) => {
    if (acceptingTaskId) return;
    setAcceptingTaskId(taskId);
    try {
      const res = await api.post<{ task: ITask; video: IVideo }>(`/api/tasks/${taskId}/accept`);
      showToast(`Accepted ${res.data.video.videoId} for ${res.data.task.stage}`);
      setActiveTaskState({
        taskId: res.data.task._id,
        task: res.data.task,
        video: res.data.video,
      });
      void mutate();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not accept task'), 'error');
      void mutate();
    } finally {
      setAcceptingTaskId(null);
    }
  };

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
    return <div className="py-16 text-center text-sm text-[#67766e]">Loading dashboard...</div>;
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-center text-sm text-[#a23d38]">
        Unable to load dashboard data. Check your MongoDB connection and refresh.
      </div>
    );
  }

  const {
    stats,
    recentMainVideos,
    tasks,
    teamAccepted,
    videoAudits = [],
    videosMap,
    users,
    logs,
  } = data;

  const stageOverviewCard = (
    <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
      <h3 className="text-[15px] font-bold text-[#17231d] mb-3.5">Stage Overview</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {STAGES.map((s) => {
          const n = stats.stageCounts[s] || 0;
          const pct = stats.totalVideos ? Math.min(100, (n / stats.totalVideos) * 100) : 0;
          return (
            <div key={s} className="bg-[#f7faf8] border border-[#e4eae6] rounded-[9px] px-3 py-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <b className="text-xs text-[#17231d]">{s}</b>
                <span className="inline-flex items-center rounded-full bg-[#eef2ef] text-[#4f6057] px-2 py-0.5 text-[11px] font-semibold">
                  {n}
                </span>
              </div>
              <div className="h-1.5 bg-[#e8eeea] rounded-full overflow-hidden">
                <span className="block h-full bg-[#16734c]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const videosCard = (
    <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
        <h3 className="text-[15px] font-bold text-[#17231d]">My Videos</h3>
        <span className="text-xs text-[#67766e]">Click ▶ to expand parts</span>
      </div>
      <VideoTrackTable
        videos={recentMainVideos}
        videosMap={videosMap}
        usersMap={usersMap}
        logs={logs}
        onAcceptOpenVideo={handleAcceptOpenVideo}
        onViewDetails={(vid) => setDetailsVideoId(vid)}
        acceptingVideoId={acceptingVideoId}
      />
    </div>
  );

  const tasksCard = (
    <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
      <h3 className="text-[15px] font-bold text-[#17231d] mb-3.5">My Tasks &amp; Open Queue</h3>
      <TaskTable
        tasks={tasks}
        videosMap={videosMap}
        usersMap={usersMap}
        onAcceptTask={handleAcceptTask}
        onOpenTask={(t) => setActiveTaskState({ taskId: t._id, task: t })}
        acceptingTaskId={acceptingTaskId}
      />
    </div>
  );

  const teamAcceptedCard =
    !isAdmin && !isShooting && teamAccepted.length > 0 ? (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
        <h3 className="text-[15px] font-bold text-[#17231d]">
          Accepted by Team ({roleLabelPlural(user?.role)})
        </h3>
        <p className="text-xs text-[#67766e] mt-0.5 mb-3.5">
          Forwarded videos already accepted by a teammate.
        </p>
        <AcceptedPoolTable
          tasks={teamAccepted}
          videosMap={videosMap}
          usersMap={usersMap}
          onViewDetails={(vid) => setDetailsVideoId(vid)}
        />
      </div>
    ) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-1">
        <div>
          <h2 className="text-[21px] font-bold text-[#17231d]">
            {isAdmin
              ? 'Manager Dashboard'
              : isShooting
                ? `Welcome, ${user?.name || ''}`
                : `Welcome, ${user?.name || ''}`}
          </h2>
          <p className="text-[13px] text-[#67766e]">
            {isAdmin
              ? 'Manage team members, monitor all video statuses, and check who shooted or edited each video.'
              : isShooting
                ? 'Create new shoot videos and track today’s shoots (use the date filter to view earlier shoots).'
                : 'Accept open tasks or continue your assigned work.'}
          </p>
        </div>

        {isAdmin ? (
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
            <Link
              href="/team"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16734c] hover:bg-[#105d3c] text-white font-semibold text-xs px-3 py-2 transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              Team Members
            </Link>
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <Link
                href="/reports"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-2 transition-colors"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#16734c]" />
                Employee Reports
              </Link>
              <Link
                href="/board"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-2 transition-colors"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#16734c]" />
                Video Tracking
              </Link>
            </div>
          </div>
        ) : (
          isShooting && (
            <button
              type="button"
              onClick={() => setNewVideoOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-lg bg-[#16734c] hover:bg-[#105d3c] text-white font-semibold text-[13px] px-4 py-2.5 transition-colors"
            >
              ＋ Add New Video
            </button>
          )
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {isAdmin ? (
          <>
            <StatsCard
              label="Main Videos"
              value={stats.mainVideos}
              foot={`${stats.childVideos} cut parts`}
              icon="▣"
            />
            <StatsCard
              label="Active Team"
              value={stats.activeTeam}
              foot={`Across ${stats.roleCount} roles`}
              icon="♙"
            />
            <StatsCard
              label="In Pipeline"
              value={stats.inPipelineCount ?? 0}
              foot="Currently in production"
              icon="◷"
            />
            <StatsCard
              label="Published"
              value={stats.publishedCount}
              foot="Completed parts & videos"
              icon="✓"
            />
          </>
        ) : isShooting ? (
          <>
            <StatsCard
              label="Today's Shoots"
              value={shootingStats.todayCount}
              foot="Current date videos"
              icon="●"
            />
            <StatsCard
              label="Total Shooted"
              value={shootingStats.totalCount}
              foot="All your shooted videos"
              icon="▣"
            />
            <StatsCard
              label="In Pipeline"
              value={shootingStats.inPipelineCount}
              foot="Editing to Publishing"
              icon="↻"
            />
            <StatsCard
              label="Published"
              value={shootingStats.publishedCount}
              foot="Completed videos"
              icon="✓"
            />
          </>
        ) : (
          <>
            <StatsCard
              label="Open to Accept"
              value={stats.openTasksCount}
              foot={`All ${roleLabelPlural(user?.role)}`}
              icon="●"
            />
            <StatsCard
              label="My Active Tasks"
              value={stats.myActiveTasksCount}
              foot="Assigned to you"
              icon="▣"
            />
            <StatsCard
              label="In Progress"
              value={stats.inProgressCount}
              foot="Working now"
              icon="↻"
            />
            <StatsCard
              label="Completed"
              value={stats.completedCount}
              foot="Done tasks"
              icon="✓"
            />
          </>
        )}
      </div>

      {isAdmin ? (
        <>
          {stageOverviewCard}
          <VideoAuditPanel
            audits={videoAudits}
            onViewDetails={(vid) => setDetailsVideoId(vid)}
          />
        </>
      ) : isShooting ? (
        <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)] space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-[15.5px] font-bold text-[#17231d]">My Shooted Videos</h3>
              <p className="text-xs text-[#67766e] mt-0.5">
                Showing current date shoots by default. Switch date filter or search Video ID to
                see other shoots.
              </p>
            </div>
            <span className="text-xs text-[#67766e]">Click ▶ to expand parts</span>
          </div>

          <VideoFilterBar
            filters={shootingFilters}
            onChange={setShootingFilters}
            categories={shootingCategories}
            languages={shootingLanguages}
            defaultFilters={SHOOTING_DEFAULT_FILTERS}
            resetLabel="Reset to Today"
            matchCount={filteredShootingVideos.length}
          />

          {filteredShootingVideos.length === 0 ? (
            <div className="py-4 text-center space-y-2.5">
              <EmptyState
                title={
                  shootingFilters.datePreset === 'today' && !shootingFilters.search
                    ? 'No videos shooted on today’s date yet.'
                    : 'No shooted videos match your filter.'
                }
                description={
                  shootingFilters.datePreset === 'today' && !shootingFilters.search
                    ? 'Click "+ Add New Video" to add a shoot, or select All Dates / another date above.'
                    : 'Try adjusting your date range, search query, or stage filter.'
                }
              />
              {shootingFilters.datePreset !== '' && (
                <button
                  type="button"
                  onClick={() =>
                    setShootingFilters({
                      ...INITIAL_VIDEO_FILTERS,
                      datePreset: '',
                    })
                  }
                  className="inline-flex items-center rounded-lg border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] px-3 py-1.5 text-xs font-semibold text-[#16734c] transition-colors"
                >
                  Show All Dates ({shootingStats.totalCount})
                </button>
              )}
            </div>
          ) : (
            <VideoTrackTable
              videos={filteredShootingVideos}
              videosMap={videosMap}
              usersMap={usersMap}
              logs={logs}
              onAcceptOpenVideo={handleAcceptOpenVideo}
              onViewDetails={(vid) => setDetailsVideoId(vid)}
              acceptingVideoId={acceptingVideoId}
            />
          )}
        </div>
      ) : (
        <>
          {tasksCard}
          {teamAcceptedCard}
          {videosCard}
        </>
      )}

      <NewVideoModal
        open={newVideoOpen}
        onClose={() => setNewVideoOpen(false)}
        users={users}
        onCreated={async () => {
          await mutate();
        }}
      />

      <VideoDetailsModal
        videoId={detailsVideoId}
        initialVideosMap={isAdmin ? undefined : videosMap}
        initialUsers={isAdmin ? undefined : users}
        initialTasks={isAdmin || isShooting ? undefined : tasks}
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
        initialUsers={users}
        onClose={() => setActiveTaskState(null)}
        onMutated={async () => {
          await mutate();
        }}
      />
    </div>
  );
}
