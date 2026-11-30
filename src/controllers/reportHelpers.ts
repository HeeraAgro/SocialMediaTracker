import { roleLabelPlural, STAGES } from '@/lib/constants';
import { getMainTrackingSummary, getVideoOpenRole, isTaskOpen } from '@/lib/workflowUtils';
import {
  EmployeePeriodStats,
  EmployeeWorkItem,
  ITask,
  IUser,
  IVideo,
  ReportsPayload,
  Stage,
  StageAuditInfo,
  StagePassInfo,
  VideoAuditRecord,
} from '@/types';

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface DateRangeFilter {
  from: string | null;
  to: string | null;
  fromTs: number | null;
  toTs: number | null;
  tzOffsetMinutes: number;
}

/** Parses optional YYYY-MM-DD bounds and client timezone offset into UTC timestamps. */
export function parseDateRange(
  fromParam: string | null,
  toParam: string | null,
  tzOffsetParam: string | null
): DateRangeFilter {
  const from = fromParam && YMD_RE.test(fromParam.trim()) ? fromParam.trim() : null;
  const to = toParam && YMD_RE.test(toParam.trim()) ? toParam.trim() : null;
  const parsedTz = tzOffsetParam !== null ? Number(tzOffsetParam) : 0;
  const tzOffsetMinutes = Number.isFinite(parsedTz) ? parsedTz : 0;

  const toBoundaryTs = (ymd: string, endOfDay: boolean): number => {
    const [y, m, d] = ymd.split('-').map(Number);
    const utcMs = endOfDay
      ? Date.UTC(y, m - 1, d, 23, 59, 59, 999)
      : Date.UTC(y, m - 1, d, 0, 0, 0, 0);
    return utcMs + tzOffsetMinutes * 60_000;
  };

  return {
    from,
    to,
    fromTs: from ? toBoundaryTs(from, false) : null,
    toTs: to ? toBoundaryTs(to, true) : null,
    tzOffsetMinutes,
  };
}

function toYmdWithOffset(isoOrDate: string | Date, tzOffsetMinutes: number): string {
  const ms = new Date(isoOrDate).getTime();
  if (Number.isNaN(ms)) return '';
  const shifted = new Date(ms - tzOffsetMinutes * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isTimestampInRange(
  value: string | Date | null | undefined,
  range: DateRangeFilter
): boolean {
  if (range.fromTs === null && range.toTs === null) return true;
  if (!value) return false;
  const ts = new Date(value).getTime();
  if (Number.isNaN(ts)) return false;
  if (range.fromTs !== null && ts < range.fromTs) return false;
  if (range.toTs !== null && ts > range.toTs) return false;
  return true;
}

export function isShootInRange(
  video: Pick<IVideo, 'shootDate' | 'createdAt'>,
  range: DateRangeFilter
): boolean {
  if (!range.from && !range.to) return true;
  const ymd =
    video.shootDate && YMD_RE.test(video.shootDate)
      ? video.shootDate
      : toYmdWithOffset(video.createdAt, range.tzOffsetMinutes);
  if (!ymd) return false;
  if (range.from && ymd < range.from) return false;
  if (range.to && ymd > range.to) return false;
  return true;
}

function findHistoryTime(
  video: IVideo,
  actionMatch: (action: string) => boolean,
  preferLast = true
): string | undefined {
  const hits = (video.history || []).filter((h) => actionMatch(h.action || ''));
  if (!hits.length) return undefined;
  return preferLast ? hits[hits.length - 1].at : hits[0].at;
}

function resolveStagePasses(
  sourceVideo: IVideo,
  stage: 'Editing' | 'Checking' | 'Cutting' | 'Publishing',
  tasksByVideoStage: Map<string, ITask[]>,
  usersMap: Record<string, IUser>
): { latest: StageAuditInfo; passes: StagePassInfo[] } {
  const key = `${sourceVideo.videoId}::${stage}`;
  const stageTasks = (tasksByVideoStage.get(key) || [])
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const acc = sourceVideo.stageAcceptances?.[stage];
  const asg = sourceVideo.stageAssignments?.[stage];

  if (stageTasks.length > 0) {
    const passes: StagePassInfo[] = stageTasks.map((t, idx) => {
      const isLast = idx === stageTasks.length - 1;
      const workerId = t.acceptedBy || t.assignedTo || undefined;
      const workerName = workerId ? usersMap[workerId]?.name : undefined;

      let name = workerName || '—';
      if (!workerName && isTaskOpen(t)) {
        name = `Open · All ${roleLabelPlural(t.assignedRole)}`;
      } else if (!workerName && isLast && acc?.userName) {
        name = acc.userName;
      } else if (!workerName && isLast && asg?.userName) {
        name = asg.userName;
      }

      const acceptedAt =
        t.acceptedAt || (isLast && acc?.at ? acc.at : undefined);
      const completedAt =
        t.stage === 'Checking' && t.status === 'Rework'
          ? t.reworkAt || t.updatedAt || undefined
          : t.status === 'Completed' || t.status === 'Published'
            ? t.completedAt || t.updatedAt || undefined
            : undefined;
      const at = completedAt || acceptedAt || t.createdAt;

      return {
        userId: workerId,
        name,
        status: t.status,
        acceptedAt: acceptedAt || undefined,
        completedAt: completedAt || undefined,
        at,
        isRework: Boolean(t.isRework),
        remark: t.reworkRemark || undefined,
      };
    });

    const latestPass = passes[passes.length - 1];
    return {
      latest: {
        userId: latestPass.userId,
        name: latestPass.name,
        status: latestPass.status,
        acceptedAt: latestPass.acceptedAt,
        completedAt: latestPass.completedAt,
        at: latestPass.at,
        remark: latestPass.remark,
      },
      passes,
    };
  }

  // Fallback when no Task doc exists (e.g. legacy or direct video record)
  const completedActionMap: Record<typeof stage, string> = {
    Editing: 'Editing completed',
    Checking: 'Checking completed',
    Cutting: 'Cutting completed',
    Publishing: 'Published',
  };
  const completedHistAt = findHistoryTime(
    sourceVideo,
    (a) => a.toLowerCase() === completedActionMap[stage].toLowerCase()
  );
  const currentIdx = STAGES.indexOf(sourceVideo.stage);
  const stageIdx = STAGES.indexOf(stage);
  const alreadyPassed =
    currentIdx > stageIdx ||
    (stage === 'Cutting' && (sourceVideo.parts?.length || 0) > 0) ||
    (stage === 'Publishing' && sourceVideo.status === 'Published');

  if (acc || asg || completedHistAt || alreadyPassed) {
    const name = acc?.userName || asg?.userName || '—';
    const userId = acc?.userId || asg?.userId || undefined;
    const completedAt =
      completedHistAt ||
      (stage === 'Cutting' ? sourceVideo.cuttingCompletedAt || undefined : undefined) ||
      (stage === 'Publishing' ? sourceVideo.publishedAt || undefined : undefined);
    const status = alreadyPassed || completedAt ? 'Completed' : sourceVideo.stage === stage ? sourceVideo.status : 'Pending';
    const info: StageAuditInfo = {
      userId,
      name,
      status,
      acceptedAt: acc?.at,
      completedAt,
      at: completedAt || acc?.at || asg?.at,
    };
    return { latest: info, passes: [{ ...info }] };
  }

  return {
    latest: { name: '—', status: 'Not Started' },
    passes: [],
  };
}

function buildCurrentHolderLabel(
  v: IVideo,
  displayStage: Stage,
  displayStatus: IVideo['status'],
  stageNote: string,
  usersMap: Record<string, IUser>
): string {
  if (displayStatus === 'Published') return stageNote || 'Published';
  if (v.type === 'Main' && (v.parts?.length || 0) > 0 && stageNote) {
    return stageNote;
  }
  if (v.status === 'Open') {
    return `Open · All ${roleLabelPlural(getVideoOpenRole(v))}`;
  }
  const acc = v.stageAcceptances?.[displayStage];
  if (acc?.userName) return `Accepted by ${acc.userName}`;
  if (v.assignedTo && usersMap[v.assignedTo]?.name) {
    return `Assigned to ${usersMap[v.assignedTo].name}`;
  }
  return '—';
}

/** Builds full audit records for every video (Main and Child). */
export function buildVideoAudits(
  allVideos: IVideo[],
  allTasks: ITask[],
  users: IUser[]
): VideoAuditRecord[] {
  const usersMap: Record<string, IUser> = {};
  for (const u of users) usersMap[u._id] = u;

  const videoMap: Record<string, IVideo> = {};
  for (const v of allVideos) videoMap[v.videoId] = v;

  const tasksByVideoStage = new Map<string, ITask[]>();
  for (const t of allTasks) {
    const key = `${t.videoId}::${t.stage}`;
    const list = tasksByVideoStage.get(key) || [];
    list.push(t);
    tasksByVideoStage.set(key, list);
  }

  const audits: VideoAuditRecord[] = allVideos.map((v) => {
    const isMain = v.type === 'Main';
    const parent = !isMain && v.parentId ? videoMap[v.parentId] || null : null;
    const sourceMain = parent || v;
    const sum = isMain ? getMainTrackingSummary(v, videoMap) : null;

    const currentStage = sum ? sum.displayStage : v.stage;
    const currentStatus = sum ? sum.displayStatus : v.status;
    const stageNote = sum ? sum.stageNote : '';

    const shooterId = sourceMain.createdBy || sourceMain.shootingEmployee || '';
    const shooter = shooterId ? usersMap[shooterId] : null;
    const shootHistoryName = sourceMain.history?.find((h) => h.action === 'Video created')?.userName;
    const shootAt =
      findHistoryTime(sourceMain, (a) => a === 'Video created', false) || sourceMain.createdAt;

    const editedRes = resolveStagePasses(sourceMain, 'Editing', tasksByVideoStage, usersMap);
    const checkedRes = resolveStagePasses(sourceMain, 'Checking', tasksByVideoStage, usersMap);
    const cutRes = resolveStagePasses(sourceMain, 'Cutting', tasksByVideoStage, usersMap);

    // Fallback for Child video if parent Cutting task isn't present
    if (!isMain && cutRes.latest.name === '—' && v.createdBy && usersMap[v.createdBy]) {
      cutRes.latest = {
        userId: v.createdBy,
        name: usersMap[v.createdBy].name,
        status: 'Completed',
        completedAt: v.createdAt,
        at: v.createdAt,
      };
    }

    let published: VideoAuditRecord['published'];
    if (isMain && (v.parts?.length || 0) > 0) {
      const children = v.parts.map((id) => videoMap[id]).filter(Boolean);
      const pubChildren = children.filter(
        (c) => c.status === 'Published' || c.stage === 'Published'
      );
      const publisherNames = Array.from(
        new Set(
          children
            .map((c) => {
              const pubTasks = tasksByVideoStage.get(`${c.videoId}::Publishing`) || [];
              const lastPub = pubTasks[pubTasks.length - 1];
              const wid = lastPub?.acceptedBy || lastPub?.assignedTo;
              return (
                (wid ? usersMap[wid]?.name : undefined) ||
                c.stageAcceptances?.Publishing?.userName ||
                (c.assignedTo ? usersMap[c.assignedTo]?.name : undefined)
              );
            })
            .filter((n): n is string => Boolean(n))
        )
      );
      const latestPubAt = pubChildren
        .map((c) => {
          const pubTasks = tasksByVideoStage.get(`${c.videoId}::Publishing`) || [];
          const lastPub = pubTasks[pubTasks.length - 1];
          return c.publishedAt || lastPub?.completedAt || '';
        })
        .filter(Boolean)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

      published = {
        name:
          publisherNames.length > 0
            ? publisherNames.join(', ')
            : children.some((c) => c.status === 'Open')
              ? 'Open · All Publishers'
              : '—',
        status:
          pubChildren.length === children.length
            ? 'Published'
            : pubChildren.length > 0
              ? `${pubChildren.length}/${children.length} Published`
              : currentStage === 'Publishing'
                ? currentStatus
                : 'Not Started',
        completedAt: latestPubAt || undefined,
        at: latestPubAt || undefined,
      };
    } else {
      const pubRes = resolveStagePasses(v, 'Publishing', tasksByVideoStage, usersMap);
      published = {
        ...pubRes.latest,
        status: v.status === 'Published' ? 'Published' : pubRes.latest.status,
        completedAt: pubRes.latest.completedAt || (v.publishedAt || undefined),
        at: pubRes.latest.completedAt || v.publishedAt || pubRes.latest.at,
        publishDate: v.publishDate || '',
        scheduledDate: v.scheduledDate || '',
        channelName: v.channelName || '',
        youtubeUrl: v.youtubeUrl || '',
      };
    }

    return {
      _id: v._id,
      videoId: v.videoId,
      title: v.title,
      type: v.type,
      parentId: v.parentId || null,
      category: v.category || '',
      language: v.language || '',
      parts: v.parts || [],
      currentStage,
      currentStatus,
      stageNote,
      currentHolder: buildCurrentHolderLabel(v, currentStage, currentStatus, stageNote, usersMap),
      shooted: {
        userId: shooterId || undefined,
        name: shooter?.name || shootHistoryName || '—',
        employeeId: shooter?.employeeId || '',
        shootDate: sourceMain.shootDate || '',
        at: shootAt,
      },
      edited: editedRes.latest,
      editingPasses: editedRes.passes,
      checked: checkedRes.latest,
      checkingPasses: checkedRes.passes,
      cut: cutRes.latest,
      published,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    };
  });

  return audits.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/** Computes period-filtered ReportsPayload for the Manager/Admin Reports view. */
export function buildReportsPayload(
  allVideos: IVideo[],
  allTasks: ITask[],
  users: IUser[],
  range: DateRangeFilter
): ReportsPayload {
  const videoMap: Record<string, IVideo> = {};
  for (const v of allVideos) videoMap[v.videoId] = v;

  const mainVideos = allVideos.filter((v) => v.type === 'Main');
  const childVideos = allVideos.filter((v) => v.type === 'Child');
  const videoAudits = buildVideoAudits(allVideos, allTasks, users);

  const periodMainShooted = mainVideos.filter((v) => isShootInRange(v, range));

  const getDoneAt = (t: ITask): string | null => {
    if (t.stage === 'Checking' && t.status === 'Rework') {
      return t.reworkAt || t.updatedAt || t.createdAt;
    }
    if (t.status === 'Completed' || t.status === 'Published') {
      return t.completedAt || t.updatedAt || t.createdAt;
    }
    return null;
  };

  const closedTasksInPeriod = allTasks.filter((t) => {
    const doneAt = getDoneAt(t);
    return doneAt ? isTimestampInRange(doneAt, range) : false;
  });

  const periodEditedTasks = closedTasksInPeriod.filter((t) => t.stage === 'Editing');
  const periodCheckedTasks = closedTasksInPeriod.filter((t) => t.stage === 'Checking');
  const periodCuttingTasks = closedTasksInPeriod.filter((t) => t.stage === 'Cutting');
  const periodPublishingTasks = closedTasksInPeriod.filter((t) => t.stage === 'Publishing');

  const employeeUsers = users.filter((u) => u.role !== 'Admin');

  const employeeStats: EmployeePeriodStats[] = employeeUsers.map((u) => {
    const uid = u._id;

    // 1. Videos shooted in period
    const myShooted = periodMainShooted.filter(
      (v) => v.createdBy === uid || v.shootingEmployee === uid
    );

    // 2. Tasks done by this employee in period
    const myDoneInPeriod = closedTasksInPeriod.filter(
      (t) => t.assignedTo === uid || t.acceptedBy === uid
    );
    const myEdited = myDoneInPeriod.filter((t) => t.stage === 'Editing');
    const myChecked = myDoneInPeriod.filter((t) => t.stage === 'Checking');
    const myCut = myDoneInPeriod.filter((t) => t.stage === 'Cutting');
    const myPublished = myDoneInPeriod.filter((t) => t.stage === 'Publishing');

    const myCutPartsInPeriod = childVideos.filter(
      (v) => v.createdBy === uid && isTimestampInRange(v.createdAt, range)
    );

    // 3. Assigned & accepted open counts in period (or all-time if no filter)
    const myTasks = allTasks.filter((t) => t.assignedTo === uid || t.acceptedBy === uid);
    const myAssignedInPeriod = myTasks.filter((t) =>
      isTimestampInRange(t.acceptedAt || t.createdAt, range)
    );
    const myAcceptedOpenInPeriod = myTasks.filter(
      (t) =>
        t.acceptedBy === uid &&
        isTimestampInRange(t.acceptedAt || t.createdAt, range)
    );
    const activeNow = myTasks.filter(
      (t) =>
        t.assignedTo === uid &&
        t.status !== 'Completed' &&
        t.status !== 'Published' &&
        !(t.stage === 'Checking' && t.status === 'Rework')
    ).length;

    const workItems: EmployeeWorkItem[] = [
      ...myShooted.map((v) => ({
        videoId: v.videoId,
        title: v.title,
        stage: 'Shooting' as Stage,
        status: v.status,
        actionLabel: 'Shooted Main Video',
        shootDate: v.shootDate || '',
        at: v.createdAt,
      })),
      ...myDoneInPeriod.map((t) => {
        const v = videoMap[t.videoId];
        const doneAt = getDoneAt(t) || t.createdAt;
        const actionLabel =
          t.stage === 'Checking' && t.status === 'Rework'
            ? 'Checked · Sent Rework'
            : `${t.stage} Completed`;
        return {
          videoId: t.videoId,
          title: v?.title || t.videoId,
          stage: t.stage,
          status: t.status,
          actionLabel,
          at: doneAt,
        };
      }),
    ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

    const shooted = myShooted.length;
    const edited = myEdited.length;
    const checked = myChecked.length;
    const cut = myCut.length;
    const published = myPublished.length;

    const primaryCount =
      u.role === 'Shooting'
        ? shooted
        : u.role === 'Editor'
          ? edited
          : u.role === 'Checker'
            ? checked
            : u.role === 'Video Cutting'
              ? cut
              : published;

    return {
      _id: uid,
      name: u.name,
      email: u.email,
      phone: u.phone || '',
      role: u.role,
      employeeId: u.employeeId || '',
      active: u.active,
      shooted,
      edited,
      editedUniqueVideos: new Set(myEdited.map((t) => t.videoId)).size,
      checked,
      checkedApproved: myChecked.filter((t) => t.status === 'Completed').length,
      checkedRework: myChecked.filter((t) => t.status === 'Rework').length,
      cut,
      cutPartsCreated: myCutPartsInPeriod.length,
      published,
      assigned: myAssignedInPeriod.length,
      acceptedOpen: myAcceptedOpenInPeriod.length,
      completed: myDoneInPeriod.length,
      activeNow,
      primaryCount,
      workItems,
    };
  });

  const inPipelineVideos = videoAudits.filter(
    (a) => a.type === 'Main' && a.currentStage !== 'Published'
  ).length;

  return {
    period: { from: range.from, to: range.to },
    summary: {
      totalVideos: allVideos.length,
      mainVideos: mainVideos.length,
      childVideos: childVideos.length,
      publishedVideos: allVideos.filter((v) => v.status === 'Published').length,
      inPipelineVideos,
      periodShooted: periodMainShooted.length,
      periodEdited: periodEditedTasks.length,
      periodChecked: periodCheckedTasks.length,
      periodCut: periodCuttingTasks.length,
      periodPublished: periodPublishingTasks.length,
    },
    employeeStats,
    videoAudits,
  };
}
