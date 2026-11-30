'use client';

import React, { useMemo, useState } from 'react';
import StatsCard from '@/components/dashboard/StatsCard';
import TaskFilterBar from '@/components/tasks/TaskFilterBar';
import TaskTable from '@/components/tasks/TaskTable';
import RecentTasksTable from '@/components/tasks/RecentTasksTable';
import AcceptedPoolTable from '@/components/tasks/AcceptedPoolTable';
import TaskModal from '@/components/tasks/TaskModal';
import VideoDetailsModal from '@/components/videos/VideoDetailsModal';
import { useTasks } from '@/hooks/useTasks';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import api, { extractErrorMessage } from '@/lib/api';
import { roleLabelPlural } from '@/lib/constants';
import {
  buildUsersMap,
  computeTaskWorkStats,
  getTaskDoneTimestamp,
  INITIAL_TASK_FILTERS,
  isTaskClosed,
  isTaskOpen,
  matchesTaskFilters,
  TaskFilterState,
} from '@/lib/workflowUtils';
import { ITask, IVideo } from '@/types';

export default function MyTasksPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'Admin';
  const isNoTasksRole = !user || isAdmin || user.role === 'Shooting';
  const { data, isLoading, error, mutate } = useTasks(!isNoTasksRole);

  const [filters, setFilters] = useState<TaskFilterState>(INITIAL_TASK_FILTERS);
  const [activeTaskState, setActiveTaskState] = useState<{
    taskId: string;
    task?: ITask;
    video?: IVideo;
  } | null>(null);
  const [detailsVideoId, setDetailsVideoId] = useState<string | null>(null);
  const [acceptingTaskId, setAcceptingTaskId] = useState<string | null>(null);

  const usersMap = useMemo(() => buildUsersMap(data?.users || []), [data?.users]);

  const { categories, languages } = useMemo(() => {
    const catSet = new Set<string>();
    const langSet = new Set<string>();
    const videosMap = data?.videosMap || {};
    for (const t of data?.tasks || []) {
      const v = videosMap[t.videoId];
      if (v?.category) catSet.add(v.category);
      if (v?.language) langSet.add(v.language);
    }
    return {
      categories: Array.from(catSet).sort((a, b) => a.localeCompare(b)),
      languages: Array.from(langSet).sort((a, b) => a.localeCompare(b)),
    };
  }, [data?.tasks, data?.videosMap]);

  const statsSourceTasks = useMemo(() => {
    const all = data?.tasks || [];
    if (isAdmin && filters.assigneeId) {
      return all.filter(
        (t) => t.assignedTo === filters.assigneeId || t.acceptedBy === filters.assigneeId
      );
    }
    return all;
  }, [data?.tasks, isAdmin, filters.assigneeId]);

  const workStats = useMemo(() => computeTaskWorkStats(statsSourceTasks), [statsSourceTasks]);

  const {
    filteredOpenTasks,
    filteredActiveTasks,
    filteredPreviousTasks,
    filteredTeamAccepted,
  } = useMemo(() => {
    const allTasks = data?.tasks || [];
    const videosMap = data?.videosMap || {};
    const openList: ITask[] = [];
    const activeList: ITask[] = [];
    const previousList: ITask[] = [];

    for (const t of allTasks) {
      if (!matchesTaskFilters(t, filters, videosMap, usersMap)) continue;
      if (isTaskClosed(t)) {
        previousList.push(t);
      } else if (isTaskOpen(t)) {
        openList.push(t);
      } else {
        activeList.push(t);
      }
    }

    previousList.sort(
      (a, b) =>
        new Date(getTaskDoneTimestamp(b)).getTime() -
        new Date(getTaskDoneTimestamp(a)).getTime()
    );

    const teamAccList = (data?.teamAccepted || []).filter((t) =>
      matchesTaskFilters(t, filters, videosMap, usersMap)
    );

    return {
      filteredOpenTasks: openList,
      filteredActiveTasks: activeList,
      filteredPreviousTasks: previousList,
      filteredTeamAccepted: teamAccList,
    };
  }, [data?.tasks, data?.teamAccepted, data?.videosMap, filters, usersMap]);

  const hasAnyFilter = Boolean(
    filters.search.trim() ||
      filters.stage ||
      filters.status ||
      filters.mode ||
      filters.category ||
      filters.language ||
      filters.assigneeId ||
      filters.datePreset
  );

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

  const toggleStageFilter = (stage: string) => {
    setFilters((prev) => ({
      ...prev,
      stage: prev.stage === stage ? '' : stage,
    }));
  };

  if (isNoTasksRole) {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-sm text-[#67766e]">
        {isAdmin
          ? 'My Tasks is for production team members only. Use Dashboard, Video Tracking, or Reports to manage videos and team reports.'
          : 'My Tasks is not needed for the Shooting role. Create new shoots from Dashboard and track them in All Videos or Video Tracking.'}
      </div>
    );
  }

  if (isLoading && !data) {
    return <div className="py-16 text-center text-sm text-[#67766e]">Loading tasks...</div>;
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-center text-sm text-[#a23d38]">
        Unable to load tasks.
      </div>
    );
  }

  const currentTotalCount = filteredOpenTasks.length + filteredActiveTasks.length;

  const fourthCard = (() => {
    if (user?.role === 'Editor') {
      const reworkSub = workStats.editingReworkDone
        ? ` · ${workStats.editingReworkDone} rework pass`
        : '';
      return {
        label: 'Editing Done',
        value: workStats.editingDone,
        foot: `${workStats.editingUniqueVideos} video${workStats.editingUniqueVideos === 1 ? '' : 's'}${reworkSub}`,
        icon: '✎',
      };
    }
    if (user?.role === 'Checker') {
      return {
        label: 'Checking Done',
        value: workStats.checkingDone,
        foot: `${workStats.checkingApproved} approved · ${workStats.checkingRework} rework`,
        icon: '☑',
      };
    }
    if (user?.role === 'Video Cutting') {
      return {
        label: 'Cutting Done',
        value: workStats.cuttingDone,
        foot: `${workStats.cuttingUniqueVideos} video${workStats.cuttingUniqueVideos === 1 ? '' : 's'} cut`,
        icon: '✂',
      };
    }
    if (user?.role === 'Publisher') {
      return {
        label: 'Publishing Done',
        value: workStats.publishingDone,
        foot: `${workStats.publishingUniqueVideos} part${workStats.publishingUniqueVideos === 1 ? '' : 's'} published`,
        icon: '▲',
      };
    }
    return {
      label: 'Editing & Checking',
      value: workStats.editingDone + workStats.checkingDone,
      foot: `${workStats.editingDone} editing · ${workStats.checkingDone} checking`,
      icon: '✎',
    };
  })();

  const currentCardFoot = workStats.activeAssignedCount
    ? [
        workStats.inProgressCount ? `${workStats.inProgressCount} in progress` : '',
        workStats.pendingCount ? `${workStats.pendingCount} pending` : '',
        workStats.activeReworkCount ? `${workStats.activeReworkCount} rework` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : 'No active assigned tasks';

  const stageSummaryPills: Array<{
    stage: string;
    label: string;
    count: number;
    sub?: string;
    show: boolean;
  }> = [
    {
      stage: 'Editing',
      label: 'Editing Done',
      count: workStats.editingDone,
      sub:
        workStats.editingDone > 0 && workStats.editingUniqueVideos !== workStats.editingDone
          ? `${workStats.editingUniqueVideos} videos`
          : undefined,
      show: isAdmin || user?.role === 'Editor' || workStats.editingDone > 0,
    },
    {
      stage: 'Checking',
      label: 'Checking Done',
      count: workStats.checkingDone,
      sub:
        workStats.checkingDone > 0
          ? `${workStats.checkingApproved} approved · ${workStats.checkingRework} rework`
          : undefined,
      show: isAdmin || user?.role === 'Checker' || workStats.checkingDone > 0,
    },
    {
      stage: 'Cutting',
      label: 'Cutting Done',
      count: workStats.cuttingDone,
      show: isAdmin || user?.role === 'Video Cutting' || workStats.cuttingDone > 0,
    },
    {
      stage: 'Publishing',
      label: 'Publishing Done',
      count: workStats.publishingDone,
      show: isAdmin || user?.role === 'Publisher' || workStats.publishingDone > 0,
    },
  ];

  const selectedEmployeeName =
    isAdmin && filters.assigneeId ? usersMap[filters.assigneeId]?.name : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="text-[21px] font-bold text-[#17231d]">My Tasks</h2>
          <p className="text-[13px] text-[#67766e]">
            {isAdmin
              ? 'Manage open and active tasks, search by Video ID or employee, and review completed work.'
              : 'Accept open tasks if available, manage your current work, and view how much editing or checking you have done.'}
          </p>
        </div>

        {workStats.openCount > 0 && (
          <a
            href="#current-tasks"
            className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full bg-[#fff4dc] border border-[#f0cf84] text-[#8f5e08] px-3 py-1.5 text-xs font-semibold hover:bg-[#fdebc4] transition-colors"
          >
            <span>●</span>
            <span>
              {workStats.openCount} task{workStats.openCount > 1 ? 's' : ''} ready to accept
            </span>
          </a>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatsCard
          label="Current Tasks"
          value={workStats.activeAssignedCount}
          foot={currentCardFoot}
          icon="▣"
        />
        <StatsCard
          label="Open to Accept"
          value={workStats.openCount}
          foot={
            workStats.openCount > 0
              ? isAdmin
                ? 'Waiting role acceptance'
                : 'Available for you to accept'
              : 'None waiting right now'
          }
          icon="●"
        />
        <StatsCard
          label="Previous Tasks Done"
          value={workStats.previousCount}
          foot={
            workStats.previousCount > 0
              ? `Across ${workStats.uniquePreviousVideos} video${workStats.uniquePreviousVideos === 1 ? '' : 's'}`
              : 'No previous tasks yet'
          }
          icon="✓"
        />
        <StatsCard
          label={fourthCard.label}
          value={fourthCard.value}
          foot={fourthCard.foot}
          icon={fourthCard.icon}
        />
      </div>

      {/* Search & Filters */}
      <TaskFilterBar
        filters={filters}
        onChange={setFilters}
        isAdmin={isAdmin}
        users={data.users}
        categories={categories}
        languages={languages}
        currentMatchCount={currentTotalCount}
        recentMatchCount={filteredPreviousTasks.length}
      />

      {/* Section 1: Current Tasks (and Open for Accept if any) */}
      <section
        id="current-tasks"
        className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15.5px] font-bold text-[#17231d]">Current Tasks</h3>
              <span className="inline-flex items-center rounded-full bg-[#eef2ef] text-[#4f6057] px-2.5 py-0.5 text-[11px] font-semibold">
                {currentTotalCount}
              </span>
              {filteredOpenTasks.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#fff4dc] text-[#8f5e08] border border-[#f0cf84] px-2.5 py-0.5 text-[11px] font-semibold">
                  ● {filteredOpenTasks.length} For Accept
                </span>
              )}
            </div>
            <p className="text-xs text-[#67766e] mt-0.5">
              {filteredOpenTasks.length > 0
                ? isAdmin
                  ? 'Open pool tasks waiting for acceptance and active tasks currently in progress.'
                  : 'Tasks available for you to accept right now and tasks assigned to you.'
                : isAdmin
                  ? 'Active tasks currently assigned across the team.'
                  : 'Tasks currently assigned to you or in progress.'}
            </p>
          </div>
        </div>

        {filteredOpenTasks.length > 0 && (
          <div className="rounded-xl border border-[#f0cf84] bg-[#fffcf3] p-3.5 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[13.5px] font-bold text-[#7c5006]">
                  {isAdmin
                    ? `🌐 Open Tasks Waiting Acceptance (${filteredOpenTasks.length})`
                    : `⏳ Available to Accept (${filteredOpenTasks.length})`}
                </span>
              </div>
              <span className="text-xs text-[#8f5e08]">
                {isAdmin
                  ? 'Click Open to assign directly or wait for role acceptance.'
                  : 'Click Accept to claim a task and start working.'}
              </span>
            </div>
            <div className="bg-white rounded-lg border border-[#f3e1b4] overflow-hidden">
              <TaskTable
                tasks={filteredOpenTasks}
                videosMap={data.videosMap}
                usersMap={usersMap}
                onAcceptTask={handleAcceptTask}
                onOpenTask={(t) => setActiveTaskState({ taskId: t._id, task: t })}
                onViewDetails={(vid) => setDetailsVideoId(vid)}
                acceptingTaskId={acceptingTaskId}
              />
            </div>
          </div>
        )}

        {filteredActiveTasks.length > 0 ? (
          <div>
            {filteredOpenTasks.length > 0 && (
              <div className="text-xs font-semibold uppercase tracking-wider text-[#67766e] mb-2">
                Assigned &amp; Active ({filteredActiveTasks.length})
              </div>
            )}
            <TaskTable
              tasks={filteredActiveTasks}
              videosMap={data.videosMap}
              usersMap={usersMap}
              onAcceptTask={handleAcceptTask}
              onOpenTask={(t) => setActiveTaskState({ taskId: t._id, task: t })}
              onViewDetails={(vid) => setDetailsVideoId(vid)}
              acceptingTaskId={acceptingTaskId}
            />
          </div>
        ) : (
          filteredOpenTasks.length === 0 && (
            <TaskTable
              tasks={[]}
              videosMap={data.videosMap}
              usersMap={usersMap}
              onAcceptTask={handleAcceptTask}
              onOpenTask={(t) => setActiveTaskState({ taskId: t._id, task: t })}
              acceptingTaskId={acceptingTaskId}
              emptyTitle={
                hasAnyFilter
                  ? 'No current tasks match your filters.'
                  : 'No current tasks or open tasks to accept right now.'
              }
              emptyDescription={
                hasAnyFilter
                  ? 'Try clearing or adjusting your search filters.'
                  : 'New tasks assigned to you or forwarded to your role will appear here.'
              }
            />
          )
        )}
      </section>

      {/* Section 2: Recent & Previous Tasks */}
      <section
        id="recent-tasks"
        className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15.5px] font-bold text-[#17231d]">
                Recent &amp; Previous Tasks
              </h3>
              <span className="inline-flex items-center rounded-full bg-[#e8f5ee] text-[#16734c] px-2.5 py-0.5 text-[11px] font-semibold">
                {filteredPreviousTasks.length}
              </span>
            </div>
            <p className="text-xs text-[#67766e] mt-0.5">
              {selectedEmployeeName
                ? `Completed and reviewed tasks by ${selectedEmployeeName}, newest first.`
                : isAdmin
                  ? 'Completed tasks and rework reviews across the team, newest first.'
                  : 'Previous editing, checking, cutting, and publishing work you have completed, newest first.'}
            </p>
          </div>
        </div>

        {/* Work Done Stage Breakdown Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-[#edf2ef]">
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, stage: '' }))}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
              !filters.stage
                ? 'bg-[#16734c] text-white border-[#16734c]'
                : 'bg-[#f8faf9] text-[#47574e] border-[#dce5df] hover:bg-[#eef2ef]'
            }`}
          >
            <span>All Previous</span>
            <span className="opacity-85">({workStats.previousCount})</span>
          </button>

          {stageSummaryPills
            .filter((p) => p.show)
            .map((pill) => {
              const active = filters.stage === pill.stage;
              return (
                <button
                  key={pill.stage}
                  type="button"
                  onClick={() => toggleStageFilter(pill.stage)}
                  title={`Filter by ${pill.stage}`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#16734c] text-white border-[#16734c]'
                      : 'bg-[#f8faf9] text-[#17231d] border-[#dce5df] hover:bg-[#eef7f2] hover:border-[#9ccdb3]'
                  }`}
                >
                  <span>{pill.label}:</span>
                  <b>{pill.count}</b>
                  {pill.sub && (
                    <span className={`text-[11px] font-normal ${active ? 'text-white/85' : 'text-[#67766e]'}`}>
                      ({pill.sub})
                    </span>
                  )}
                </button>
              );
            })}
        </div>

        <RecentTasksTable
          tasks={filteredPreviousTasks}
          videosMap={data.videosMap}
          usersMap={usersMap}
          onOpenTask={(t) => setActiveTaskState({ taskId: t._id, task: t })}
          onViewDetails={(vid) => setDetailsVideoId(vid)}
          emptyTitle={
            hasAnyFilter
              ? 'No previous tasks match your filters.'
              : 'No previous tasks completed yet.'
          }
          emptyDescription={
            hasAnyFilter
              ? 'Try clearing or adjusting your search filters.'
              : 'Once you complete editing, checking, cutting, or publishing tasks, your history will appear here.'
          }
        />
      </section>

      {!isAdmin && filteredTeamAccepted.length > 0 && (
        <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
          <h3 className="text-[15px] font-bold text-[#17231d]">
            Accepted by Other {roleLabelPlural(user?.role)}
          </h3>
          <p className="text-xs text-[#67766e] mt-0.5 mb-3.5">
            Forwarded videos already accepted by a teammate.
          </p>
          <AcceptedPoolTable
            tasks={filteredTeamAccepted}
            videosMap={data.videosMap}
            usersMap={usersMap}
            onViewDetails={(vid) => setDetailsVideoId(vid)}
          />
        </div>
      )}

      <TaskModal
        taskId={activeTaskState?.taskId || null}
        initialTask={activeTaskState?.task}
        initialVideo={activeTaskState?.video}
        initialVideosMap={data.videosMap}
        initialUsers={data.users}
        onClose={() => setActiveTaskState(null)}
        onMutated={async () => {
          await mutate();
        }}
      />

      <VideoDetailsModal
        videoId={detailsVideoId}
        initialVideosMap={data.videosMap}
        initialUsers={data.users}
        initialTasks={data.tasks}
        onClose={() => setDetailsVideoId(null)}
        onSelectVideo={(vid) => setDetailsVideoId(vid)}
        onOpenTask={(tid, task, video) =>
          setActiveTaskState({ taskId: tid, task, video })
        }
        onMutated={async () => {
          await mutate();
        }}
      />
    </div>
  );
}
