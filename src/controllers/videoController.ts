import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Video from '@/models/Video';
import Task from '@/models/Task';
import User from '@/models/User';
import Log from '@/models/Log';
import { JWTPayload } from '@/lib/auth';
import { roleLabelPlural } from '@/lib/constants';
import { serializeUser } from '@/controllers/userController';
import {
  applyStageAssignmentToVideo,
  createLog,
  resolveRoleAssignment,
  serializeTaskDoc,
  serializeVideoDoc,
  userTouchedVideo,
} from '@/controllers/workflowHelpers';

export async function listVideosController(
  req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  await dbConnect();
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get('scope'); // 'board' returns full board visibility like HTML workflowBoard

  const [rawVideos, rawTasks, rawUsers, rawLogs] = await Promise.all([
    Video.find({}).sort({ createdAt: 1 }).lean(),
    Task.find({}).lean(),
    User.find({}).lean(),
    Log.find({}).sort({ at: -1 }).limit(300).lean(),
  ]);

  const allVideos = rawVideos.map(serializeVideoDoc);
  const users = rawUsers.map(serializeUser);

  const videoMap: Record<string, ReturnType<typeof serializeVideoDoc>> = {};
  for (const v of allVideos) videoMap[v.videoId] = v;

  if (currentUser.role === 'Admin' || scope === 'board' || scope === 'all') {
    return NextResponse.json({
      videos: allVideos,
      videosMap: videoMap,
      users,
      logs: rawLogs.map((l) => ({ ...l, _id: String(l._id), at: new Date(l.at).toISOString() })),
    });
  }

  const userTaskVideoIds = new Set<string>();
  for (const t of rawTasks) {
    if (
      t.assignedTo === currentUser.id ||
      (t.assignmentMode === 'open' && t.assignedRole === currentUser.role)
    ) {
      userTaskVideoIds.add(t.videoId);
    }
  }

  const visibleVideos = allVideos.filter((v) => {
    if (userTouchedVideo(v, currentUser.id, currentUser.role, userTaskVideoIds)) return true;
    if (v.type === 'Main' && (v.parts || []).length > 0) {
      return v.parts.some((pid) => {
        const ch = videoMap[pid];
        return ch ? userTouchedVideo(ch, currentUser.id, currentUser.role, userTaskVideoIds) : false;
      });
    }
    return false;
  });

  return NextResponse.json({
    videos: visibleVideos,
    videosMap: videoMap,
    users,
    logs: rawLogs.map((l) => ({ ...l, _id: String(l._id), at: new Date(l.at).toISOString() })),
  });
}

export async function createVideoController(
  req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  try {
    if (currentUser.role !== 'Shooting') {
      return NextResponse.json({ error: 'Only Shooting users can create main videos' }, { status: 403 });
    }

    const body = await req.json();
    const videoId = String(body?.videoId || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    const title = String(body?.title || '').trim();
    const category = String(body?.category || '').trim();
    const shootDate = String(body?.shootDate || '').trim();
    const language = String(body?.language || '').trim();
    const assignment = body?.assignment || {};

    if (!videoId) {
      return NextResponse.json({ error: 'Video ID is required (alphanumeric)' }, { status: 400 });
    }
    if (!title) {
      return NextResponse.json({ error: 'Video Name is required' }, { status: 400 });
    }

    await dbConnect();

    const existing = await Video.findOne({ videoId }).lean();
    if (existing) {
      return NextResponse.json(
        { error: `Video ID ${videoId} already exists. Use a different ID.` },
        { status: 409 }
      );
    }

    const resolved = await resolveRoleAssignment('Editor', {
      mode: assignment.mode,
      assigneeId: assignment.assigneeId,
    });
    if (resolved.error) {
      return NextResponse.json({ error: resolved.error }, { status: 400 });
    }

    const now = new Date().toISOString();
    const video = new Video({
      videoId,
      title,
      category,
      shootDate,
      language,
      type: 'Main',
      parentId: null,
      createdBy: currentUser.id,
      shootingEmployee: currentUser.id,
      assignedTo: null,
      openForRole: null,
      stage: 'Editing',
      status: 'Pending',
      parts: [],
      stageAssignments: {},
      stageAcceptances: {},
      acceptanceHistory: [],
      reworkHistory: [],
      history: [
        {
          userId: currentUser.id,
          userName: currentUser.name,
          action: 'Video created',
          at: now,
        },
      ],
    });

    const task = await applyStageAssignmentToVideo(video, 'Editing', 'Editor', resolved);
    await video.save();

    const detail =
      resolved.mode === 'open'
        ? `Forwarded to all ${roleLabelPlural('Editor')} (open for acceptance)`
        : `Assigned to ${resolved.targetUser!.name}`;

    await createLog({
      videoId: video.videoId,
      action:
        resolved.mode === 'open'
          ? 'Created and forwarded to All Editors'
          : 'Created and submitted by Shooting',
      by: currentUser.name,
      byUserId: currentUser.id,
      detail,
    });

    return NextResponse.json(
      {
        video: serializeVideoDoc(video.toObject()),
        task: serializeTaskDoc(task.toObject()),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('createVideoController error:', error);
    return NextResponse.json({ error: 'Failed to create video' }, { status: 500 });
  }
}

export async function getVideoDetailsController(
  videoIdParam: string,
  currentUser: JWTPayload
): Promise<NextResponse> {
  await dbConnect();
  const videoId = String(videoIdParam || '').trim().toUpperCase();
  const rawVideo = await Video.findOne({ videoId }).lean();

  if (!rawVideo) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 });
  }

  const video = serializeVideoDoc(rawVideo);

  const [rawParent, rawChildren, rawTasks, rawUsers, rawLogs] = await Promise.all([
    video.parentId ? Video.findOne({ videoId: video.parentId }).lean() : Promise.resolve(null),
    video.parts?.length ? Video.find({ videoId: { $in: video.parts } }).lean() : Promise.resolve([]),
    Task.find({
      $or: [
        { videoId: video.videoId },
        ...(video.parentId ? [{ videoId: video.parentId }] : []),
      ],
    }).lean(),
    User.find({}).lean(),
    Log.find({
      videoId: { $in: [video.videoId, ...(video.parentId ? [video.parentId] : [])] },
    })
      .sort({ at: -1 })
      .lean(),
  ]);

  const myActiveTask = rawTasks.find(
    (t) =>
      t.videoId === video.videoId &&
      t.assignedTo === currentUser.id &&
      t.status !== 'Completed' &&
      !(t.stage === 'Checking' && t.status === 'Rework')
  );

  return NextResponse.json({
    video,
    parent: rawParent ? serializeVideoDoc(rawParent) : null,
    children: rawChildren.map(serializeVideoDoc),
    myActiveTask: myActiveTask ? serializeTaskDoc(myActiveTask) : null,
    users: rawUsers.map(serializeUser),
    logs: rawLogs.map((l) => ({ ...l, _id: String(l._id), at: new Date(l.at).toISOString() })),
  });
}
