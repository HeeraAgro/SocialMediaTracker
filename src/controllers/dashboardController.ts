import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Video from '@/models/Video';
import Task from '@/models/Task';
import User from '@/models/User';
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

  if (isShooting) {
    const [rawMyMain, rawUsers] = await Promise.all([
      Video.find({
        type: 'Main',
        $or: [{ createdBy: currentUser.id }, { shootingEmployee: currentUser.id }],
      })
        .sort({ createdAt: 1 })
        .lean(),
      User.find({}).select('name email role employeeId active').lean(),
    ]);

    const myMainVideos = rawMyMain.map(serializeVideoDoc);
    const childIds = myMainVideos.flatMap((v) => v.parts || []);
    const rawChildren = childIds.length
      ? await Video.find({ videoId: { $in: childIds } }).lean()
      : [];
    const childVideos = rawChildren.map(serializeVideoDoc);

    const videoMap: Record<string, IVideo> = {};
    for (const v of [...myMainVideos, ...childVideos]) {
      videoMap[v.videoId] = v;
    }

    const stageCounts = {} as Record<Stage, number>;
    for (const s of STAGES) stageCounts[s] = 0;

    return NextResponse.json({
      stats: {
        totalVideos: myMainVideos.length,
        mainVideos: myMainVideos.length,
        childVideos: childVideos.length,
        activeTeam: 0,
        roleCount: EMPLOYEE_ROLES.length,
        activeTasks: 0,
        openTasksCount: 0,
        myActiveTasksCount: 0,
        inProgressCount: 0,
        completedCount: 0,
        publishedCount: childVideos.filter((v) => v.status === 'Published').length,
        inPipelineCount: 0,
        stageCounts,
      },
      recentMainVideos: myMainVideos.slice().reverse(),
      tasks: [],
      teamAccepted: [],
      videoAudits: [],
      videosMap: videoMap,
      users: rawUsers.map(serializeUser),
      logs: [],
    });
  }

  const [rawVideos, rawTasks, rawUsers] = await Promise.all([
    Video.find({}).sort({ createdAt: 1 }).lean(),
    Task.find({}).lean(),
    User.find({}).select('name email role employeeId active').lean(),
  ]);

  const allVideos = rawVideos.map(serializeVideoDoc);
  const allTasks = rawTasks.map(serializeTaskDoc);
  const users = rawUsers.map(serializeUser);

  const videoMap: Record<string, IVideo> = {};
  for (const v of allVideos) videoMap[v.videoId] = v;

  const userTaskVideoIds = new Set<string>();
  if (!isAdmin) {
    for (const t of allTasks) {
      if (
        t.assignedTo === currentUser.id ||
        (t.assignmentMode === 'open' && t.assignedRole === currentUser.role)
      ) {
        userTaskVideoIds.add(t.videoId);
      }
    }
  }

  const visibleVideos = isAdmin
    ? []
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
  const recentMainVideos = isAdmin ? [] : mainVids.slice().reverse().slice(0, 20);

  const userDashboardTasks = isAdmin
    ? []
    : sortTasksForView(
        allTasks.filter(
          (t) =>
            t.assignedTo === currentUser.id ||
            (isTaskOpen(t) && t.assignedRole === currentUser.role)
        )
      );

  const videoAudits = isAdmin ? buildVideoAudits(allVideos, allTasks, users) : [];

  const teamAccepted = isAdmin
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
    stageCounts[s] = 0;
  }

  let totalMainVideos = 0;
  let totalChildVideos = 0;
  let totalPublishedCount = 0;
  for (const v of allVideos) {
    if (v.stage in stageCounts) stageCounts[v.stage]++;
    if (v.type === 'Main') totalMainVideos++;
    else if (v.type === 'Child') totalChildVideos++;
    if (v.status === 'Published') totalPublishedCount++;
  }

  let activeTeamCount = 0;
  for (const u of users) {
    if (u.role !== 'Admin' && u.active) activeTeamCount++;
  }

  let inProgressCount = 0;
  let completedCount = 0;
  for (const t of userDashboardTasks) {
    if (t.assignedTo === currentUser.id) {
      if (t.status === 'In Progress') inProgressCount++;
      else if (t.status === 'Completed') completedCount++;
    }
  }

  const stats = {
    totalVideos: allVideos.length,
    mainVideos: isAdmin ? totalMainVideos : mainVids.length,
    childVideos: totalChildVideos,
    activeTeam: activeTeamCount,
    roleCount: EMPLOYEE_ROLES.length,
    activeTasks: 0,
    openTasksCount: openTasks.length,
    myActiveTasksCount: myActiveTasks.length,
    inProgressCount,
    completedCount,
    publishedCount: totalPublishedCount,
    inPipelineCount: isAdmin
      ? videoAudits.filter((a) => a.type === 'Main' && a.currentStage !== 'Published').length
      : 0,
    stageCounts,
  };

  return NextResponse.json({
    stats,
    recentMainVideos,
    tasks: userDashboardTasks.slice(0, 20),
    teamAccepted: teamAccepted.slice(0, 12),
    videoAudits,
    videosMap: isAdmin ? {} : videoMap,
    users: isAdmin ? [] : users,
    logs: [],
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
