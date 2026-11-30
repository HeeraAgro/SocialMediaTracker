import { roleLabelPlural, stageRole, STAGES } from '@/lib/constants';
import {
  ILog,
  IStageAcceptance,
  IStageAssignment,
  ITask,
  IUser,
  IVideo,
  Role,
  Stage,
} from '@/types';

export function buildUsersMap(users: IUser[] = []): Record<string, IUser> {
  const map: Record<string, IUser> = {};
  for (const u of users) map[u._id] = u;
  return map;
}

export function getTaskRole(t: Pick<ITask, 'assignedRole' | 'stage'>): Role | null {
  return t.assignedRole || stageRole(t.stage);
}

export function isTaskOpen(t: Pick<ITask, 'status' | 'assignedTo'>): boolean {
  return t.status === 'Open' && !t.assignedTo;
}

export function isTaskClosed(t: Pick<ITask, 'status' | 'stage'>): boolean {
  return (
    t.status === 'Completed' ||
    t.status === 'Published' ||
    (t.stage === 'Checking' && t.status === 'Rework')
  );
}

export function getTaskDoneTimestamp(
  t: Pick<ITask, 'completedAt' | 'reworkAt' | 'updatedAt' | 'createdAt' | 'status'>
): string {
  return (
    t.completedAt ||
    (t.status === 'Rework' ? t.reworkAt : null) ||
    t.updatedAt ||
    t.createdAt
  );
}

export interface TaskWorkStats {
  openCount: number;
  activeAssignedCount: number;
  inProgressCount: number;
  pendingCount: number;
  activeReworkCount: number;
  previousCount: number;
  uniquePreviousVideos: number;
  editingDone: number;
  editingUniqueVideos: number;
  editingReworkDone: number;
  checkingDone: number;
  checkingApproved: number;
  checkingRework: number;
  cuttingDone: number;
  cuttingUniqueVideos: number;
  publishingDone: number;
  publishingUniqueVideos: number;
}

export function computeTaskWorkStats(tasks: ITask[]): TaskWorkStats {
  const openTasks = tasks.filter((t) => isTaskOpen(t));
  const activeAssigned = tasks.filter((t) => !isTaskOpen(t) && !isTaskClosed(t));
  const previous = tasks.filter((t) => isTaskClosed(t));

  const editingTasks = previous.filter((t) => t.stage === 'Editing');
  const checkingTasks = previous.filter((t) => t.stage === 'Checking');
  const cuttingTasks = previous.filter((t) => t.stage === 'Cutting');
  const publishingTasks = previous.filter((t) => t.stage === 'Publishing');

  return {
    openCount: openTasks.length,
    activeAssignedCount: activeAssigned.length,
    inProgressCount: activeAssigned.filter((t) => t.status === 'In Progress').length,
    pendingCount: activeAssigned.filter((t) => t.status === 'Pending').length,
    activeReworkCount: activeAssigned.filter((t) => t.status === 'Rework').length,
    previousCount: previous.length,
    uniquePreviousVideos: new Set(previous.map((t) => t.videoId)).size,
    editingDone: editingTasks.length,
    editingUniqueVideos: new Set(editingTasks.map((t) => t.videoId)).size,
    editingReworkDone: editingTasks.filter((t) => t.isRework).length,
    checkingDone: checkingTasks.length,
    checkingApproved: checkingTasks.filter((t) => t.status === 'Completed').length,
    checkingRework: checkingTasks.filter((t) => t.status === 'Rework').length,
    cuttingDone: cuttingTasks.length,
    cuttingUniqueVideos: new Set(cuttingTasks.map((t) => t.videoId)).size,
    publishingDone: publishingTasks.length,
    publishingUniqueVideos: new Set(publishingTasks.map((t) => t.videoId)).size,
  };
}

export interface TaskFilterState {
  search: string;
  stage: string;
  status: string;
  mode: string;
  category: string;
  language: string;
  assigneeId: string;
  datePreset: '' | 'today' | '7d' | '30d' | 'custom';
  dateFrom: string;
  dateTo: string;
}

export const INITIAL_TASK_FILTERS: TaskFilterState = {
  search: '',
  stage: '',
  status: '',
  mode: '',
  category: '',
  language: '',
  assigneeId: '',
  datePreset: '',
  dateFrom: '',
  dateTo: '',
};

function getDateWindowBounds(filters: TaskFilterState): { fromTs: number | null; toTs: number | null } {
  const now = new Date();
  if (filters.datePreset === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    return { fromTs: start, toTs: null };
  }
  if (filters.datePreset === '7d') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0).getTime();
    return { fromTs: start, toTs: null };
  }
  if (filters.datePreset === '30d') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0).getTime();
    return { fromTs: start, toTs: null };
  }
  if (filters.datePreset === 'custom') {
    const fromTs = filters.dateFrom
      ? new Date(`${filters.dateFrom}T00:00:00`).getTime()
      : null;
    const toTs = filters.dateTo
      ? new Date(`${filters.dateTo}T23:59:59.999`).getTime()
      : null;
    return {
      fromTs: fromTs !== null && !Number.isNaN(fromTs) ? fromTs : null,
      toTs: toTs !== null && !Number.isNaN(toTs) ? toTs : null,
    };
  }
  return { fromTs: null, toTs: null };
}

export function matchesTaskFilters(
  t: ITask,
  filters: TaskFilterState,
  videosMap: Record<string, IVideo>,
  usersMap: Record<string, IUser>
): boolean {
  const v = videosMap[t.videoId];
  const assignedUser = t.assignedTo ? usersMap[t.assignedTo] : null;
  const acceptedUser = t.acceptedBy ? usersMap[t.acceptedBy] : null;
  const creatorUser = v?.createdBy ? usersMap[v.createdBy] : null;

  if (filters.stage && t.stage !== filters.stage) return false;
  if (filters.status && t.status !== filters.status) return false;

  if (filters.mode === 'open_accept' && !isTaskOpen(t)) return false;
  if (filters.mode === 'accepted' && !(t.assignmentMode === 'open' && Boolean(t.acceptedBy))) return false;
  if (filters.mode === 'single' && t.assignmentMode !== 'single') return false;
  if (filters.mode === 'rework' && !(t.isRework || t.status === 'Rework')) return false;

  if (filters.category && (v?.category || '') !== filters.category) return false;
  if (filters.language && (v?.language || '') !== filters.language) return false;
  if (
    filters.assigneeId &&
    t.assignedTo !== filters.assigneeId &&
    t.acceptedBy !== filters.assigneeId
  ) {
    return false;
  }

  const { fromTs, toTs } = getDateWindowBounds(filters);
  if (fromTs !== null || toTs !== null) {
    const dateRef = isTaskClosed(t)
      ? getTaskDoneTimestamp(t)
      : t.acceptedAt || t.createdAt;
    const taskTs = new Date(dateRef).getTime();
    if (Number.isNaN(taskTs)) return false;
    if (fromTs !== null && taskTs < fromTs) return false;
    if (toTs !== null && taskTs > toTs) return false;
  }

  const q = filters.search.trim().toLowerCase();
  if (q) {
    const haystack = [
      t.videoId,
      t._id,
      v?.parentId,
      v?.title,
      v?.cutTitle,
      v?.publishTitle,
      v?.category,
      v?.language,
      v?.channelName,
      t.stage,
      t.status,
      t.reworkRemark,
      v?.lastReworkRemark,
      v?.stageRemarks,
      v?.remarks,
      assignedUser?.name,
      acceptedUser?.name,
      creatorUser?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (!haystack.includes(q)) return false;
  }

  return true;
}

export function getVideoOpenRole(v: Pick<IVideo, 'openForRole' | 'stage'>): Role | null {
  return v.openForRole || stageRole(v.stage);
}

export function getStageAcceptances(
  v: IVideo,
  videosMap: Record<string, IVideo>
): Record<string, IStageAcceptance> {
  const parent = v.type === 'Child' && v.parentId ? videosMap[v.parentId] : null;
  return { ...(parent?.stageAcceptances || {}), ...(v.stageAcceptances || {}) };
}

export function getStageAssignments(
  v: IVideo,
  videosMap: Record<string, IVideo>
): Record<string, IStageAssignment> {
  const parent = v.type === 'Child' && v.parentId ? videosMap[v.parentId] : null;
  return { ...(parent?.stageAssignments || {}), ...(v.stageAssignments || {}) };
}

export function formatAssigneeLabel(v: IVideo, usersMap: Record<string, IUser>): string {
  if (v.status === 'Open') {
    const role = getVideoOpenRole(v);
    return `All ${roleLabelPlural(role)} (Waiting Accept)`;
  }
  const acc = v.stageAcceptances?.[v.stage];
  if (acc) return `${acc.userName} (Accepted)`;
  return (v.assignedTo ? usersMap[v.assignedTo]?.name : '') || '—';
}

export function formatTaskAssigneeLabel(t: ITask, usersMap: Record<string, IUser>): string {
  if (isTaskOpen(t)) return `All ${roleLabelPlural(getTaskRole(t))} (Open)`;
  if (t.acceptedBy) {
    return `${usersMap[t.acceptedBy]?.name || '—'} (Accepted)`;
  }
  return (t.assignedTo ? usersMap[t.assignedTo]?.name : '') || '—';
}

export interface MainTrackingSummary {
  children: IVideo[];
  displayStage: Stage;
  displayStatus: IVideo['status'];
  stageNote: string;
  pubCount: number;
  inPubCount: number;
}

export function getMainTrackingSummary(
  v: IVideo,
  videosMap: Record<string, IVideo>
): MainTrackingSummary {
  const children = (v.parts || []).map((id) => videosMap[id]).filter(Boolean);
  if (!children.length) {
    return {
      children,
      displayStage: v.stage,
      displayStatus: v.status,
      stageNote: '',
      pubCount: 0,
      inPubCount: 0,
    };
  }

  const pubCount = children.filter(
    (c) => c.status === 'Published' || c.stage === 'Published'
  ).length;
  const inPubCount = children.filter((c) => c.stage === 'Publishing').length;
  const openPubCount = children.filter(
    (c) => c.stage === 'Publishing' && c.status === 'Open'
  ).length;
  const anyInProgress = children.some((c) => c.status === 'In Progress');

  if (pubCount === children.length) {
    return {
      children,
      displayStage: 'Published',
      displayStatus: 'Published',
      stageNote: `All ${children.length} parts published`,
      pubCount,
      inPubCount,
    };
  }
  if (pubCount > 0) {
    return {
      children,
      displayStage: 'Publishing',
      displayStatus: 'In Progress',
      stageNote: `Cutting ✓ · ${pubCount}/${children.length} published`,
      pubCount,
      inPubCount,
    };
  }
  if (inPubCount > 0) {
    const pubStatus = anyInProgress
      ? 'In Progress'
      : openPubCount === inPubCount
        ? 'Open'
        : 'Pending';
    const pubNote = openPubCount
      ? `Cutting ✓ · ${inPubCount} at Publisher (${openPubCount} open)`
      : `Cutting ✓ · ${inPubCount} at Publisher`;
    return {
      children,
      displayStage: 'Publishing',
      displayStatus: pubStatus,
      stageNote: pubNote,
      pubCount,
      inPubCount,
    };
  }

  return {
    children,
    displayStage: v.stage,
    displayStatus: v.status,
    stageNote: '',
    pubCount,
    inPubCount,
  };
}

export interface PipelineStepView {
  stage: Stage;
  label: string;
  state: 'done' | 'active' | 'open' | 'rework' | 'pending';
  person: string;
  isAccepted: boolean;
}

export function buildPipelineSteps(
  v: IVideo,
  videosMap: Record<string, IVideo>,
  usersMap: Record<string, IUser>,
  logs: ILog[] = []
): PipelineStepView[] {
  const parent = v.type === 'Child' && v.parentId ? videosMap[v.parentId] : null;
  const sourceMain = parent || v;
  const currentIdx = STAGES.indexOf(v.stage);
  const children =
    v.type === 'Main' ? (v.parts || []).map((id) => videosMap[id]).filter(Boolean) : [];
  const pubCount = children.filter(
    (c) => c.status === 'Published' || c.stage === 'Published'
  ).length;
  const hasForwardedParts = children.some(
    (c) => c.stage === 'Publishing' || c.stage === 'Published'
  );
  const stageAcceptances = getStageAcceptances(v, videosMap);
  const stageAssignments = getStageAssignments(v, videosMap);

  const stageLogs: Record<string, { by: string; at: string }> = {};
  const historySources = parent ? [...(parent.history || []), ...(v.history || [])] : v.history || [];
  for (const h of historySources) {
    if (!h.action) continue;
    const actLower = h.action.toLowerCase();
    for (const s of STAGES) {
      if (actLower.includes(s.toLowerCase())) {
        const byName = h.userName || (h.userId ? usersMap[h.userId]?.name : '') || '';
        if (byName && !stageLogs[s]) {
          stageLogs[s] = { by: byName, at: h.at };
        }
      }
    }
  }

  const logSources = parent ? [parent.videoId, v.videoId] : [v.videoId];
  logs
    .filter((l) => l.videoId && logSources.includes(l.videoId))
    .forEach((l) => {
      STAGES.forEach((s) => {
        if (l.action && l.action.toLowerCase().includes(s.toLowerCase()) && !stageLogs[s]) {
          stageLogs[s] = { by: l.by, at: l.at };
        }
      });
    });

  const creatorId = sourceMain.createdBy || sourceMain.shootingEmployee || '';
  stageLogs['Shooting'] = {
    by: (creatorId ? usersMap[creatorId]?.name : '') || '—',
    at: sourceMain.createdAt,
  };

  if (v.type === 'Child') {
    const cutter = v.createdBy ? usersMap[v.createdBy] : null;
    if (cutter && !stageLogs['Cutting']) {
      stageLogs['Cutting'] = { by: cutter.name, at: v.createdAt };
    }
  } else if (children.length && !stageLogs['Cutting']) {
    const cutter = children[0].createdBy ? usersMap[children[0].createdBy] : null;
    if (cutter) {
      stageLogs['Cutting'] = {
        by: cutter.name,
        at: v.cuttingCompletedAt || children[0].createdAt,
      };
    }
  }

  const openPubCount = children.filter(
    (c) => c.stage === 'Publishing' && c.status === 'Open'
  ).length;
  const childPublishers = Array.from(
    new Set(
      children
        .map(
          (c) =>
            c.stageAcceptances?.['Publishing']?.userName ||
            (c.assignedTo ? usersMap[c.assignedTo]?.name : undefined)
        )
        .filter((x): x is string => Boolean(x))
    )
  );
  const pubSummaryName =
    childPublishers.length === 0
      ? openPubCount > 0
        ? 'All Publishers (Open)'
        : '—'
      : childPublishers.length === 1
        ? openPubCount > 0
          ? `${childPublishers[0]} +${openPubCount} open`
          : childPublishers[0]
        : `${childPublishers[0]} +${childPublishers.length - 1}`;

  return STAGES.map((s, i) => {
    let state: PipelineStepView['state'] = 'pending';
    let label: string = s;
    const acc = stageAcceptances[s];
    const asg = stageAssignments[s];
    let person = acc?.userName || stageLogs[s]?.by || asg?.userName || '';
    let isAccepted = Boolean(acc);

    if (v.type === 'Main' && children.length) {
      if (i <= 2) {
        state = 'done';
      } else if (s === 'Cutting') {
        state =
          v.status === 'Completed' || v.status === 'Published' || hasForwardedParts
            ? 'done'
            : 'active';
        if (!person) person = (v.assignedTo ? usersMap[v.assignedTo]?.name : '') || '';
      } else if (s === 'Publishing') {
        if (pubCount === children.length) {
          state = 'done';
        } else if (hasForwardedParts) {
          state = openPubCount === children.length ? 'open' : 'active';
          label = `Publishing (${pubCount}/${children.length})`;
        }
        if (!person) person = pubSummaryName;
      } else if (s === 'Published') {
        if (pubCount === children.length) {
          state = 'done';
          label = `Published (${pubCount}/${children.length})`;
        } else if (pubCount > 0) {
          state = 'active';
          label = `Published (${pubCount}/${children.length})`;
        }
        if (pubCount > 0 && !person) person = pubSummaryName;
      }
    } else {
      if (i < currentIdx || (i === currentIdx && (v.status === 'Published' || v.status === 'Completed'))) {
        state = 'done';
      } else if (i === currentIdx) {
        if (v.status === 'Open') {
          state = 'open';
          isAccepted = false;
          person = `All ${roleLabelPlural(getVideoOpenRole(v))} (Open)`;
        } else {
          state = v.status === 'Rework' ? 'rework' : 'active';
          if (!person) person = (v.assignedTo ? usersMap[v.assignedTo]?.name : '') || '';
        }
      }
    }

    return { stage: s, label, state, person, isAccepted };
  });
}

export function isHttpUrl(val?: string | null): boolean {
  return Boolean(val && /^https?:\/\//i.test(val.trim()));
}

export function formatDateTime(value?: string | Date | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(value?: string | Date | null): string {
  if (!value) return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [y, m, d] = value.trim().split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type ReportDatePreset = '' | 'today' | '7d' | '30d' | 'month';

export function getPresetDateRange(preset: ReportDatePreset): { from: string; to: string } {
  const now = new Date();
  const today = toLocalYmd(now);
  if (preset === 'today') {
    return { from: today, to: today };
  }
  if (preset === '7d') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    return { from: toLocalYmd(start), to: today };
  }
  if (preset === '30d') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
    return { from: toLocalYmd(start), to: today };
  }
  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: toLocalYmd(start), to: today };
  }
  return { from: '', to: '' };
}

export interface VideoFilterState {
  search: string;
  stage: string;
  status: string;
  type: '' | 'Main' | 'Child';
  category: string;
  language: string;
  creatorId: string;
  datePreset: '' | 'today' | '7d' | 'month' | '30d' | 'custom';
  dateFrom: string;
  dateTo: string;
}

export const INITIAL_VIDEO_FILTERS: VideoFilterState = {
  search: '',
  stage: '',
  status: '',
  type: '',
  category: '',
  language: '',
  creatorId: '',
  datePreset: '',
  dateFrom: '',
  dateTo: '',
};

export function getVideoShootYmd(v: Pick<IVideo, 'shootDate' | 'createdAt'>): string {
  if (v.shootDate && /^\d{4}-\d{2}-\d{2}$/.test(v.shootDate.trim())) {
    return v.shootDate.trim();
  }
  const d = new Date(v.createdAt);
  return Number.isNaN(d.getTime()) ? '' : toLocalYmd(d);
}

export function resolveVideoFilterBounds(filters: VideoFilterState): {
  from: string;
  to: string;
} {
  if (filters.datePreset === 'custom') {
    return { from: filters.dateFrom, to: filters.dateTo };
  }
  if (filters.datePreset) {
    return getPresetDateRange(filters.datePreset);
  }
  if (filters.dateFrom || filters.dateTo) {
    return { from: filters.dateFrom, to: filters.dateTo };
  }
  return { from: '', to: '' };
}

export function matchesVideoFilters(
  v: IVideo,
  filters: VideoFilterState,
  videosMap: Record<string, IVideo>,
  usersMap: Record<string, IUser>
): boolean {
  const isMain = v.type === 'Main';
  const sum = isMain ? getMainTrackingSummary(v, videosMap) : null;
  const effStage = sum ? sum.displayStage : v.stage;
  const effStatus = sum ? sum.displayStatus : v.status;
  const children = sum ? sum.children : [];

  if (filters.type && v.type !== filters.type) return false;

  if (filters.stage) {
    const matchesSelf = v.stage === filters.stage || effStage === filters.stage;
    const matchesChild = children.some((ch) => ch.stage === filters.stage);
    if (!matchesSelf && !matchesChild) return false;
  }

  if (filters.status) {
    const matchesSelf = v.status === filters.status || effStatus === filters.status;
    const matchesChild = children.some((ch) => ch.status === filters.status);
    if (!matchesSelf && !matchesChild) return false;
  }

  if (filters.category && (v.category || '') !== filters.category) return false;
  if (filters.language && (v.language || '') !== filters.language) return false;

  const creatorId = v.createdBy || v.shootingEmployee || '';
  if (filters.creatorId) {
    const parentCreator =
      v.type === 'Child' && v.parentId ? videosMap[v.parentId]?.createdBy || '' : '';
    if (creatorId !== filters.creatorId && parentCreator !== filters.creatorId) {
      return false;
    }
  }

  const { from, to } = resolveVideoFilterBounds(filters);
  if (from || to) {
    const ymd = getVideoShootYmd(v);
    if (!ymd) return false;
    if (from && ymd < from) return false;
    if (to && ymd > to) return false;
  }

  const q = filters.search.trim().toLowerCase();
  if (q) {
    const creatorName = creatorId ? usersMap[creatorId]?.name || '' : '';
    const assigneeName = v.assignedTo ? usersMap[v.assignedTo]?.name || '' : '';
    const accName = v.stageAcceptances?.[v.stage]?.userName || '';
    const childText = children
      .map((ch) => {
        const chOwner = ch.assignedTo ? usersMap[ch.assignedTo]?.name || '' : '';
        return `${ch.videoId} ${ch.title} ${chOwner}`;
      })
      .join(' ');

    const haystack = [
      v.videoId,
      v.parentId,
      v.title,
      v.cutTitle,
      v.publishTitle,
      v.category,
      v.language,
      v.channelName,
      v.stage,
      effStage,
      v.status,
      effStatus,
      creatorName,
      assigneeName,
      accName,
      childText,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (!haystack.includes(q)) return false;
  }

  return true;
}
