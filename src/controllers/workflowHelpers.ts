import User from '@/models/User';
import Task, { TaskDoc } from '@/models/Task';
import Log from '@/models/Log';
import { VideoDoc } from '@/models/Video';
import { stageRole } from '@/lib/constants';
import { AssignmentMode, ITask, IVideo, Role, Stage, VideoStatus } from '@/types';

export function serializeVideoDoc(v: VideoDoc | Record<string, unknown>): IVideo {
  const doc = v as Record<string, unknown>;
  return {
    ...(doc as unknown as IVideo),
    _id: String(doc._id),
    parentId: (doc.parentId as string) || null,
    assignedTo: (doc.assignedTo as string) || null,
    openForRole: (doc.openForRole as Role) || null,
    stageAssignments: (doc.stageAssignments as IVideo['stageAssignments']) || {},
    stageAcceptances: (doc.stageAcceptances as IVideo['stageAcceptances']) || {},
    acceptanceHistory: (doc.acceptanceHistory as IVideo['acceptanceHistory']) || [],
    reworkHistory: (doc.reworkHistory as IVideo['reworkHistory']) || [],
    parts: (doc.parts as string[]) || [],
    history: (doc.history as IVideo['history']) || [],
    createdAt: doc.createdAt ? new Date(doc.createdAt as string | Date).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt as string | Date).toISOString() : undefined,
  };
}

export function serializeTaskDoc(t: TaskDoc | Record<string, unknown>): ITask {
  const doc = t as Record<string, unknown>;
  return {
    ...(doc as unknown as ITask),
    _id: String(doc._id),
    assignedTo: (doc.assignedTo as string) || null,
    acceptedBy: (doc.acceptedBy as string) || null,
    acceptedAt: doc.acceptedAt ? new Date(doc.acceptedAt as string | Date).toISOString() : null,
    reworkAt: doc.reworkAt ? new Date(doc.reworkAt as string | Date).toISOString() : null,
    completedAt: doc.completedAt ? new Date(doc.completedAt as string | Date).toISOString() : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt as string | Date).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt as string | Date).toISOString() : undefined,
  };
}

export function getTaskRole(t: { assignedRole?: string; stage: string }): Role | null {
  return (t.assignedRole as Role) || stageRole(t.stage);
}

export function isTaskOpen(t: { status: string; assignedTo?: string | null }): boolean {
  return t.status === 'Open' && !t.assignedTo;
}

export function sortTasksForView<
  T extends {
    status: string;
    stage: string;
    createdAt: string | Date;
    completedAt?: string | Date | null;
    reworkAt?: string | Date | null;
    updatedAt?: string | Date;
  },
>(tasks: T[]): T[] {
  const rank = (t: T) => {
    if (t.status === 'Open') return 0;
    if (
      t.status === 'Completed' ||
      t.status === 'Published' ||
      (t.stage === 'Checking' && t.status === 'Rework')
    ) {
      return 2;
    }
    return 1;
  };
  const getSortDate = (t: T, r: number) => {
    if (r === 2) {
      return new Date(
        t.completedAt || (t.status === 'Rework' ? t.reworkAt : null) || t.updatedAt || t.createdAt
      ).getTime();
    }
    return new Date(t.createdAt).getTime();
  };
  return tasks.slice().sort((a, b) => {
    const ar = rank(a);
    const br = rank(b);
    if (ar !== br) return ar - br;
    return getSortDate(b, br) - getSortDate(a, ar);
  });
}

export function userTouchedVideo(
  v: IVideo | VideoDoc,
  uid: string,
  role: Role,
  openOrAssignedTaskVideoIds: Set<string>
): boolean {
  return (
    v.assignedTo === uid ||
    v.createdBy === uid ||
    v.shootingEmployee === uid ||
    (v.history || []).some((h) => h.userId === uid) ||
    (v.acceptanceHistory || []).some((a) => a.userId === uid) ||
    openOrAssignedTaskVideoIds.has(v.videoId) ||
    (v.status === 'Open' && (v.openForRole || stageRole(v.stage)) === role)
  );
}

export async function createLog(params: {
  videoId?: string;
  action: string;
  by: string;
  byUserId?: string;
  detail?: string;
}): Promise<void> {
  await Log.create({
    videoId: params.videoId || '',
    action: params.action,
    by: params.by,
    byUserId: params.byUserId || '',
    detail: params.detail || '',
    at: new Date(),
  });
}

export interface AssignmentInput {
  mode: AssignmentMode;
  assigneeId?: string | null;
}

export async function resolveRoleAssignment(
  nextRole: Role,
  input: AssignmentInput
): Promise<{ error?: string; mode: AssignmentMode; targetUser?: { id: string; name: string } | null }> {
  const mode: AssignmentMode = input?.mode === 'open' ? 'open' : 'single';

  if (mode === 'open') {
    const activeCount = await User.countDocuments({ role: nextRole, active: true });
    if (activeCount === 0) {
      return { error: `No active ${nextRole} users. Ask Admin to add one.`, mode };
    }
    return { mode: 'open', targetUser: null };
  }

  if (!input?.assigneeId) {
    return { error: `Please select a ${nextRole}`, mode };
  }

  const target = await User.findById(input.assigneeId).lean();
  if (!target || !target.active || target.role !== nextRole) {
    return { error: `Selected user is not an active ${nextRole}`, mode };
  }

  return {
    mode: 'single',
    targetUser: { id: String(target._id), name: target.name },
  };
}

export async function applyStageAssignmentToVideo(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  videoDoc: any,
  nextStage: Stage,
  nextRole: Role,
  resolved: { mode: AssignmentMode; targetUser?: { id: string; name: string } | null },
  opts: { isRework?: boolean; reworkRemark?: string } = {}
) {
  const now = new Date().toISOString();
  const isRework = Boolean(opts.isRework);

  videoDoc.stage = nextStage;
  videoDoc.stageAssignments = { ...(videoDoc.stageAssignments || {}) };
  videoDoc.stageAcceptances = { ...(videoDoc.stageAcceptances || {}) };
  if (isRework) {
    delete videoDoc.stageAcceptances[nextStage];
  }
  videoDoc.isRework = isRework;

  let taskStatus: VideoStatus;
  if (resolved.mode === 'open') {
    videoDoc.assignedTo = null;
    videoDoc.openForRole = nextRole;
    videoDoc.status = 'Open';
    videoDoc.stageAssignments[nextStage] = { mode: 'open', role: nextRole, at: now };
    taskStatus = 'Open';
  } else {
    videoDoc.assignedTo = resolved.targetUser!.id;
    videoDoc.openForRole = null;
    videoDoc.status = isRework ? 'Rework' : 'Pending';
    videoDoc.stageAssignments[nextStage] = {
      mode: 'single',
      userId: resolved.targetUser!.id,
      userName: resolved.targetUser!.name,
      at: now,
    };
    taskStatus = isRework ? 'Rework' : 'Pending';
  }

  videoDoc.markModified('stageAssignments');
  videoDoc.markModified('stageAcceptances');

  const task = await Task.create({
    videoId: videoDoc.videoId,
    stage: nextStage,
    assignedTo: resolved.mode === 'open' ? null : resolved.targetUser!.id,
    assignedRole: nextRole,
    assignmentMode: resolved.mode,
    acceptedBy: null,
    acceptedAt: null,
    isRework,
    reworkRemark: opts.reworkRemark || '',
    status: taskStatus,
  });

  return task;
}
