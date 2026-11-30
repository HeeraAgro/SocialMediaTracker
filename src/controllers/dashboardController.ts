import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Video from '@/models/Video';
import Task from '@/models/Task';
import User from '@/models/User';
import Log from '@/models/Log';
import { JWTPayload } from '@/lib/auth';
import { EMPLOYEE_ROLES, STAGES } from '@/lib/constants';
import { serializeUser } from '@/controllers/userController';
import {
  buildReportsPayload,
  buildVideoAudits,
  parseDateRange,
} from '@/controllers/reportHelpers';
import {
  isTaskOpen,
  serializeTaskDoc,
  serializeVideoDoc,
  sortTasksForView,
  userTouchedVideo,
} from '@/controllers/workflowHelpers';
import { IVideo, Stage } from '@/types';

export async function getDashboardController(currentUser: JWTPayload): Promise<NextResponse> {
  await dbConnect();

  const isAdmin = currentUser.role === 'Admin';
  const isShooting = currentUser.role === 'Shooting';

  const [rawVideos, rawTasks, rawUsers, rawLogs] = await Promise.all([
    Video.find({}).sort({ createdAt: 1 }).lean(),
    Task.find({}).lean(),
    User.find({}).lean(),
    Log.find({}).sort({ at: -1 }).limit(300).lean(),
  ]);

  const allVideos = rawVideos.map(serializeVideoDoc);
  const allTasks = rawTasks.map(serializeTaskDoc);
  const users = rawUsers.map(serializeUser);
  const logs = rawLogs.map((l) => ({ ...l, _id: String(l._id), at: new Date(l.at).toISOString() }));

  const videoMap: Record<string, IVideo> = {};
  for (const v of allVideos) videoMap[v.videoId] = v;

  const userTaskVideoIds = new Set<string>();
  for (const t of allTasks) {
    if (
      t.assignedTo === currentUser.id ||
      (t.assignmentMode === 'open' && t.assignedRole === currentUser.role)
    ) {
      userTaskVideoIds.add(t.videoId);
    }
  }

  const visibleVideos = isAdmin
    ? allVideos
    : allVideos.filter((v) => {
        if (userTouchedVideo(v, currentUser.id, currentUser.role, userTaskVideoIds)) return true;
        if (v.type === 'Main' && (v.parts || []).length > 0) {
          return v.parts.some((pid) => {
            const ch = videoMap[pid];
            return ch ? userTouchedVideo(ch, currentUser.id, currentUser.role, userTaskVideoIds) : false;
          });
        }
        return false;
      });

  const mainVids = visibleVideos.filter((v) => v.type === 'Main');
  const recentMainVideos = isShooting
    ? mainVids.slice().reverse()
    : mainVids.slice().reverse().slice(0, 8);

  const userDashboardTasks =
    isAdmin || isShooting
      ? []
      : sortTasksForView(
          allTasks.filter(
            (t) =>
              t.assignedTo === currentUser.id ||
              (isTaskOpen(t) && t.assignedRole === currentUser.role)
          )
        );

  const videoAudits = isAdmin ? buildVideoAudits(allVideos, allTasks, users) : [];

  const teamAccepted =
    isAdmin || isShooting
      ? []
      : allTasks
        .filter(
          (t) =>
            t.assignmentMode === 'open' &&
            t.assignedRole === currentUser.role &&
            Boolean(t.acceptedBy) &&
            t.acceptedBy !== currentUser.id
        )
        .sort(
          (a, b) =>
            new Date(b.acceptedAt || b.createdAt).getTime() -
            new Date(a.acceptedAt || a.createdAt).getTime()
        );

  const openTasks = userDashboardTasks.filter((t) => isTaskOpen(t));
  const myActiveTasks = userDashboardTasks.filter(
    (t) =>
      t.assignedTo === currentUser.id &&
      t.status !== 'Completed' &&
      !(t.stage === 'Checking' && t.status === 'Rework')
  );

  const stageCounts = {} as Record<Stage, number>;
  for (const s of STAGES) {
    stageCounts[s] = allVideos.filter((v) => v.stage === s).length;
  }

  const stats = {
    totalVideos: allVideos.length,
    mainVideos: mainVids.length,
    childVideos: allVideos.filter((v) => v.type === 'Child').length,
    activeTeam: users.filter((u) => u.role !== 'Admin' && u.active).length,
    roleCount: EMPLOYEE_ROLES.length,
    activeTasks: allTasks.filter(
      (t) => t.status === 'Open' || t.status === 'Pending' || t.status === 'In Progress'
    ).length,
    openTasksCount: openTasks.length,
    myActiveTasksCount: myActiveTasks.length,
    inProgressCount: userDashboardTasks.filter(
      (t) => t.assignedTo === currentUser.id && t.status === 'In Progress'
    ).length,
    completedCount: userDashboardTasks.filter(
      (t) => t.assignedTo === currentUser.id && t.status === 'Completed'
    ).length,
    publishedCount: allVideos.filter((v) => v.status === 'Published').length,
    inPipelineCount: isAdmin
      ? videoAudits.filter((a) => a.type === 'Main' && a.currentStage !== 'Published').length
      : 0,
    stageCounts,
  };

  return NextResponse.json({
    stats,
    recentMainVideos,
    tasks: userDashboardTasks.slice(0, 8),
    teamAccepted: teamAccepted.slice(0, 6),
    videoAudits,
    videosMap: videoMap,
    users,
    logs,
  });
}

export async function getReportsController(req: NextRequest): Promise<NextResponse> {
  await dbConnect();

  const { searchParams } = new URL(req.url);
  const range = parseDateRange(
    searchParams.get('from'),
    searchParams.get('to'),
    searchParams.get('tzOffset')
  );

  const [rawVideos, rawTasks, rawUsers] = await Promise.all([
    Video.find({}).sort({ createdAt: 1 }).lean(),
    Task.find({}).lean(),
    User.find({}).sort({ createdAt: 1 }).lean(),
  ]);

  const allVideos = rawVideos.map(serializeVideoDoc);
  const allTasks = rawTasks.map(serializeTaskDoc);
  const users = rawUsers.map(serializeUser);

  const payload = buildReportsPayload(allVideos, allTasks, users, range);
  return NextResponse.json(payload);
}
