import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Task from '@/models/Task';
import Video from '@/models/Video';
import User from '@/models/User';
import { JWTPayload } from '@/lib/auth';
import { NEXT_STAGE_MAP, ROLE_STAGE_MAP, roleLabelPlural } from '@/lib/constants';
import { serializeUser } from '@/controllers/userController';
import {
  applyStageAssignmentToVideo,
  createLog,
  getTaskRole,
  isTaskOpen,
  resolveRoleAssignment,
  serializeTaskDoc,
  serializeVideoDoc,
  sortTasksForView,
} from '@/controllers/workflowHelpers';
import { IVideo } from '@/types';

function persistFieldsFromBody(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  taskDoc: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  videoDoc: any,
  body: Record<string, unknown>
) {
  taskDoc.status = 'In Progress';

  if (body.publishDate !== undefined) {
    videoDoc.publishDate = String(body.publishDate || '');
  }
  if (body.publishTitle !== undefined) {
    const pt = String(body.publishTitle || '').trim();
    if (pt) {
      if (!videoDoc.cutTitle && videoDoc.title && videoDoc.title !== pt) {
        videoDoc.cutTitle = videoDoc.title;
      }
      videoDoc.publishTitle = pt;
      videoDoc.title = pt;
    }
  }
  if (body.scheduledDate !== undefined) {
    videoDoc.scheduledDate = String(body.scheduledDate || '');
  }
  if (body.channelName !== undefined) {
    videoDoc.channelName = String(body.channelName || '').trim();
  }
  if (body.outputUrl !== undefined) {
    const out = String(body.outputUrl || '').trim();
    videoDoc.outputUrl = out;
    if (taskDoc.stage === 'Publishing') {
      videoDoc.youtubeUrl = out;
    }
  }
  if (body.stageRemarks !== undefined && taskDoc.stage !== 'Editing') {
    videoDoc.stageRemarks = String(body.stageRemarks || '');
  }
}

export async function listTasksController(
  _req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  await dbConnect();

  const isAdmin = currentUser.role === 'Admin';
  const roleStage =
    currentUser.role !== 'Admin' ? ROLE_STAGE_MAP[currentUser.role] : undefined;
  const openOrFilter: Record<string, unknown>[] = [
    { status: 'Open', assignedTo: { $in: [null, ''] }, assignedRole: currentUser.role },
  ];
  if (roleStage) {
    openOrFilter.push({
      status: 'Open',
      assignedTo: { $in: [null, ''] },
      assignedRole: { $in: [null, ''] },
      stage: roleStage,
    });
  }

  const [rawTasks, rawTeamAccepted, rawUsers] = await Promise.all([
    isAdmin
      ? Task.find({}).lean()
      : Task.find({
          $or: [
            { assignedTo: currentUser.id },
            { acceptedBy: currentUser.id },
            ...openOrFilter,
          ],
        }).lean(),
    isAdmin
      ? Promise.resolve([])
      : Task.find({
          assignmentMode: 'open',
          assignedRole: currentUser.role,
          acceptedBy: { $nin: [null, '', currentUser.id] },
        })
          .sort({ acceptedAt: -1, createdAt: -1 })
          .lean(),
    User.find({}).select('name email role employeeId active').lean(),
  ]);

  const tasks = sortTasksForView(rawTasks.map(serializeTaskDoc));
  const teamAccepted = rawTeamAccepted.map(serializeTaskDoc);

  const videoIds = Array.from(new Set([...tasks, ...teamAccepted].map((t) => t.videoId)));
  const rawVideos = videoIds.length ? await Video.find({ videoId: { $in: videoIds } }).lean() : [];
  const videos = rawVideos.map(serializeVideoDoc);

  const parentAndChildIds = Array.from(
    new Set([
      ...videos.map((v) => v.parentId).filter((pid): pid is string => Boolean(pid)),
      ...videos.flatMap((v) => v.parts || []),
    ])
  ).filter((id) => !videoIds.includes(id));

  const rawRelated = parentAndChildIds.length
    ? await Video.find({ videoId: { $in: parentAndChildIds } }).lean()
    : [];
  const relatedVideos = rawRelated.map(serializeVideoDoc);

  const videosMap: Record<string, IVideo> = {};
  for (const v of [...videos, ...relatedVideos]) {
    videosMap[v.videoId] = v;
  }

  return NextResponse.json({
    tasks,
    teamAccepted,
    videosMap,
    users: rawUsers.map(serializeUser),
  });
}

export async function getTaskDetailController(
  taskId: string,
  currentUser: JWTPayload
): Promise<NextResponse> {
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }

  await dbConnect();
  const rawTask = await Task.findById(taskId).lean();
  if (!rawTask) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

  const task = serializeTaskDoc(rawTask);
  const taskRole = getTaskRole(task);

  if (
    currentUser.role !== 'Admin' &&
    task.assignedTo !== currentUser.id &&
    !(isTaskOpen(task) && taskRole === currentUser.role)
  ) {
    return NextResponse.json({ error: 'Access denied to this task' }, { status: 403 });
  }

  const [rawVideo, rawUsers] = await Promise.all([
    Video.findOne({ videoId: task.videoId }).lean(),
    User.find({}).select('name email role employeeId active').lean(),
  ]);

  if (!rawVideo) return NextResponse.json({ error: 'Associated video not found' }, { status: 404 });
  const video = serializeVideoDoc(rawVideo);

  const extraIds = [
    ...(video.parentId ? [video.parentId] : []),
    ...(video.parts || []),
  ];
  const rawExtra = extraIds.length ? await Video.find({ videoId: { $in: extraIds } }).lean() : [];
  const videosMap: Record<string, IVideo> = { [video.videoId]: video };
  for (const ev of rawExtra.map(serializeVideoDoc)) {
    videosMap[ev.videoId] = ev;
  }

  return NextResponse.json({
    task,
    video,
    videosMap,
    users: rawUsers.map(serializeUser),
  });
}

async function performTaskAcceptance(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  taskQuery: Record<string, any>,
  currentUser: JWTPayload
): Promise<NextResponse> {
  await dbConnect();

  const existingTask = await Task.findOne(taskQuery).lean();
  if (!existingTask) {
    return NextResponse.json({ error: 'Task not found or already closed' }, { status: 404 });
  }

  const taskRole = getTaskRole(existingTask);
  if (currentUser.role !== taskRole) {
    return NextResponse.json(
      { error: `Only ${roleLabelPlural(taskRole)} can accept this task` },
      { status: 403 }
    );
  }

  const nowDate = new Date();
  const nowIso = nowDate.toISOString();

  // Atomic check-and-set prevents two employees claiming the same Open task simultaneously
  const claimed = await Task.findOneAndUpdate(
    { _id: existingTask._id, status: 'Open', assignedTo: null },
    {
      $set: {
        assignedTo: currentUser.id,
        acceptedBy: currentUser.id,
        acceptedAt: nowDate,
        status: 'In Progress',
      },
    },
    { new: true }
  );

  if (!claimed) {
    const takerId = existingTask.acceptedBy || existingTask.assignedTo;
    const taker = takerId ? await User.findById(takerId).lean() : null;
    const takerName = taker?.name || 'another person';
    return NextResponse.json(
      { error: `Already accepted for ${existingTask.stage} by ${takerName}` },
      { status: 409 }
    );
  }

  const video = await Video.findOne({ videoId: claimed.videoId });
  if (!video) {
    return NextResponse.json({ error: 'Associated video not found' }, { status: 404 });
  }

  video.assignedTo = currentUser.id;
  video.openForRole = null;
  video.status = 'In Progress';
  video.isRework = false;
  video.stageAcceptances = { ...(video.stageAcceptances || {}) };
  video.stageAcceptances[claimed.stage] = {
    userId: currentUser.id,
    userName: currentUser.name,
    at: nowIso,
    mode: 'open',
  };
  video.markModified('stageAcceptances');

  video.acceptanceHistory = video.acceptanceHistory || [];
  video.acceptanceHistory.push({
    stage: claimed.stage,
    userId: currentUser.id,
    userName: currentUser.name,
    at: nowIso,
    mode: 'open',
    isRework: Boolean(claimed.isRework),
  });

  video.history = video.history || [];
  video.history.push({
    userId: currentUser.id,
    userName: currentUser.name,
    action: `Accepted for ${claimed.stage}`,
    at: nowIso,
  });

  await video.save();

  await createLog({
    videoId: video.videoId,
    action: `Accepted for ${claimed.stage}`,
    by: currentUser.name,
    byUserId: currentUser.id,
    detail: `Accepted by ${currentUser.name} from All ${roleLabelPlural(taskRole)}`,
  });

  return NextResponse.json({
    task: serializeTaskDoc(claimed.toObject()),
    video: serializeVideoDoc(video.toObject()),
  });
}

export async function acceptTaskController(
  taskId: string,
  currentUser: JWTPayload
): Promise<NextResponse> {
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }
  return performTaskAcceptance({ _id: taskId }, currentUser);
}

export async function acceptVideoOpenTaskController(
  videoIdParam: string,
  currentUser: JWTPayload
): Promise<NextResponse> {
  const videoId = String(videoIdParam || '').trim().toUpperCase();
  return performTaskAcceptance(
    {
      videoId,
      status: 'Open',
      assignedTo: null,
      assignedRole: currentUser.role,
    },
    currentUser
  );
}

export async function adminAssignOpenTaskController(
  taskId: string,
  req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  if (currentUser.role !== 'Admin') {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }

  const body = await req.json();
  const assigneeId = String(body?.assigneeId || '');
  if (!assigneeId || !mongoose.Types.ObjectId.isValid(assigneeId)) {
    return NextResponse.json({ error: 'Select a valid employee' }, { status: 400 });
  }

  await dbConnect();
  const [task, targetUser] = await Promise.all([
    Task.findById(taskId),
    User.findById(assigneeId).lean(),
  ]);

  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  if (!isTaskOpen(task)) {
    return NextResponse.json({ error: 'Task is no longer open for assignment' }, { status: 400 });
  }
  if (!targetUser || !targetUser.active || targetUser.role !== task.assignedRole) {
    return NextResponse.json(
      { error: `Selected employee is not an active ${task.assignedRole}` },
      { status: 400 }
    );
  }

  const video = await Video.findOne({ videoId: task.videoId });
  if (!video) return NextResponse.json({ error: 'Video not found' }, { status: 404 });

  const nowIso = new Date().toISOString();
  task.assignedTo = String(targetUser._id);
  task.assignmentMode = 'single';
  task.status = 'Pending';
  await task.save();

  video.assignedTo = String(targetUser._id);
  video.openForRole = null;
  video.status = 'Pending';
  video.stageAssignments = { ...(video.stageAssignments || {}) };
  video.stageAssignments[task.stage] = {
    mode: 'single',
    userId: String(targetUser._id),
    userName: targetUser.name,
    at: nowIso,
  };
  video.markModified('stageAssignments');
  await video.save();

  await createLog({
    videoId: video.videoId,
    action: `Assigned ${task.stage} task`,
    by: currentUser.name,
    byUserId: currentUser.id,
    detail: `Assigned to ${targetUser.name}`,
  });

  return NextResponse.json({
    task: serializeTaskDoc(task.toObject()),
    video: serializeVideoDoc(video.toObject()),
  });
}

export async function saveTaskProgressController(
  taskId: string,
  req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }

  await dbConnect();
  const task = await Task.findById(taskId);
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

  if (task.assignedTo !== currentUser.id && currentUser.role !== 'Admin') {
    return NextResponse.json({ error: 'This task is not assigned to you' }, { status: 403 });
  }
  if (task.status === 'Completed' || (task.stage === 'Checking' && task.status === 'Rework')) {
    return NextResponse.json({ error: 'Task is already closed' }, { status: 400 });
  }

  const video = await Video.findOne({ videoId: task.videoId });
  if (!video) return NextResponse.json({ error: 'Video not found' }, { status: 404 });

  const body = (await req.json()) as Record<string, unknown>;
  persistFieldsFromBody(task, video, body);
  video.status = 'In Progress';

  await Promise.all([task.save(), video.save()]);

  return NextResponse.json({
    task: serializeTaskDoc(task.toObject()),
    video: serializeVideoDoc(video.toObject()),
  });
}

export async function completeTaskController(
  taskId: string,
  req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }

  await dbConnect();
  const task = await Task.findById(taskId);
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

  if (task.assignedTo !== currentUser.id && currentUser.role !== 'Admin') {
    return NextResponse.json({ error: 'This task is not assigned to you' }, { status: 403 });
  }
  if (task.status === 'Completed' || (task.stage === 'Checking' && task.status === 'Rework')) {
    return NextResponse.json({ error: 'Task is already closed' }, { status: 400 });
  }
  if (task.stage === 'Cutting') {
    return NextResponse.json(
      { error: 'Use the Part Generator inside Cutting task to create and forward parts.' },
      { status: 400 }
    );
  }

  const video = await Video.findOne({ videoId: task.videoId });
  if (!video) return NextResponse.json({ error: 'Video not found' }, { status: 404 });

  const body = (await req.json()) as Record<string, unknown>;
  persistFieldsFromBody(task, video, body);

  const nowDate = new Date();
  const nowIso = nowDate.toISOString();

  if (task.stage === 'Publishing') {
    task.status = 'Completed';
    task.completedAt = nowDate;
    video.status = 'Published';
    video.stage = 'Published';
    video.publishedAt = nowIso;

    const pubDetail = [
      video.channelName ? `Channel: ${video.channelName}` : '',
      video.publishDate ? `Publish Date: ${video.publishDate}` : '',
      video.scheduledDate ? `Scheduled: ${video.scheduledDate}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    video.history = video.history || [];
    video.history.push({
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'Published',
      detail: pubDetail,
      at: nowIso,
    });

    await Promise.all([
      task.save(),
      video.save(),
      createLog({
        videoId: video.videoId,
        action: 'Published',
        by: currentUser.name,
        byUserId: currentUser.id,
        detail: pubDetail,
      }),
    ]);

    return NextResponse.json({
      task: serializeTaskDoc(task.toObject()),
      video: serializeVideoDoc(video.toObject()),
    });
  }

  const nextInfo = NEXT_STAGE_MAP[task.stage];
  if (!nextInfo) {
    return NextResponse.json({ error: 'No next stage available' }, { status: 400 });
  }

  const assignment = (body.assignment || {}) as { mode?: 'single' | 'open'; assigneeId?: string };
  const resolved = await resolveRoleAssignment(nextInfo.role, {
    mode: assignment.mode || 'single',
    assigneeId: assignment.assigneeId,
  });
  if (resolved.error) {
    return NextResponse.json({ error: resolved.error }, { status: 400 });
  }

  task.status = 'Completed';
  task.completedAt = nowDate;
  const nextTask = await applyStageAssignmentToVideo(video, nextInfo.stage, nextInfo.role, resolved);

  video.history = video.history || [];
  video.history.push({
    userId: currentUser.id,
    userName: currentUser.name,
    action: `${task.stage} completed`,
    at: nowIso,
  });

  const detail =
    resolved.mode === 'open'
      ? `Forwarded to all ${roleLabelPlural(nextInfo.role)} (open for acceptance)`
      : `Assigned to ${resolved.targetUser!.name}`;

  await Promise.all([
    task.save(),
    video.save(),
    createLog({
      videoId: video.videoId,
      action: `${task.stage} completed`,
      by: currentUser.name,
      byUserId: currentUser.id,
      detail,
    }),
  ]);

  return NextResponse.json({
    task: serializeTaskDoc(task.toObject()),
    nextTask: serializeTaskDoc(nextTask.toObject()),
    video: serializeVideoDoc(video.toObject()),
  });
}

export async function reworkTaskController(
  taskId: string,
  req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  if (!mongoose.Types.ObjectId.isValid(taskId)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
  }

  await dbConnect();
  const task = await Task.findById(taskId);
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

  if (task.assignedTo !== currentUser.id && currentUser.role !== 'Admin') {
    return NextResponse.json({ error: 'This task is not assigned to you' }, { status: 403 });
  }
  if (task.stage !== 'Checking') {
    return NextResponse.json({ error: 'Only Checking tasks can be sent back for rework' }, { status: 400 });
  }
  if (task.status === 'Completed' || task.status === 'Rework') {
    return NextResponse.json({ error: 'Task is already closed' }, { status: 400 });
  }

  const video = await Video.findOne({ videoId: task.videoId });
  if (!video) return NextResponse.json({ error: 'Video not found' }, { status: 404 });

  const body = (await req.json()) as Record<string, unknown>;
  persistFieldsFromBody(task, video, body);

  const remark = String(body.remark ?? body.stageRemarks ?? video.stageRemarks ?? '').trim();
  const assignment = (body.assignment || {}) as { mode?: 'single' | 'open'; assigneeId?: string };

  const resolved = await resolveRoleAssignment('Editor', {
    mode: assignment.mode || 'single',
    assigneeId: assignment.assigneeId,
  });
  if (resolved.error) {
    return NextResponse.json({ error: resolved.error }, { status: 400 });
  }

  const nowDate = new Date();
  const nowIso = nowDate.toISOString();

  task.status = 'Rework';
  task.reworkRemark = remark;
  task.reworkAt = nowDate;

  video.stageRemarks = '';
  video.lastReworkRemark = remark;
  video.lastReworkBy = currentUser.id;
  video.lastReworkAt = nowIso;
  video.reworkHistory = video.reworkHistory || [];
  video.reworkHistory.push({
    remark,
    by: currentUser.id,
    byName: currentUser.name,
    at: nowIso,
  });

  const reworkTask = await applyStageAssignmentToVideo(video, 'Editing', 'Editor', resolved, {
    isRework: true,
    reworkRemark: remark,
  });

  video.history = video.history || [];
  video.history.push({
    userId: currentUser.id,
    userName: currentUser.name,
    action: 'Sent back for rework',
    detail: remark,
    at: nowIso,
  });

  const assignDetail =
    resolved.mode === 'open'
      ? 'Forwarded to all Editors for rework'
      : `Reassigned to ${resolved.targetUser!.name}`;

  await Promise.all([
    task.save(),
    video.save(),
    createLog({
      videoId: video.videoId,
      action: 'Sent back for rework',
      by: currentUser.name,
      byUserId: currentUser.id,
      detail: remark ? `${assignDetail} — Remark: ${remark}` : assignDetail,
    }),
  ]);

  return NextResponse.json({
    task: serializeTaskDoc(task.toObject()),
    reworkTask: serializeTaskDoc(reworkTask.toObject()),
    video: serializeVideoDoc(video.toObject()),
  });
}

export async function submitCutPartsController(
  req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  try {
    const body = await req.json();
    const taskId = String(body?.taskId || '');
    const parentId = String(body?.parentId || '').trim().toUpperCase();
    const rawParts = Array.isArray(body?.parts) ? body.parts : [];
    const stageRemarks = String(body?.stageRemarks || '');

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    }
    if (!parentId || !rawParts.length || rawParts.length > 30) {
      return NextResponse.json({ error: 'Provide between 1 and 30 cut parts' }, { status: 400 });
    }

    await dbConnect();
    const [task, parentVideo, activePublishers] = await Promise.all([
      Task.findById(taskId),
      Video.findOne({ videoId: parentId }),
      User.find({ role: 'Publisher', active: true }).lean(),
    ]);

    if (!task) return NextResponse.json({ error: 'Cutting task not found' }, { status: 404 });
    if (task.stage !== 'Cutting') {
      return NextResponse.json({ error: 'Task is not in Cutting stage' }, { status: 400 });
    }
    if (task.assignedTo !== currentUser.id && currentUser.role !== 'Admin') {
      return NextResponse.json({ error: 'This task is not assigned to you' }, { status: 403 });
    }
    if (!parentVideo) {
      return NextResponse.json({ error: 'Parent video not found' }, { status: 404 });
    }
    if (!activePublishers.length) {
      return NextResponse.json(
        { error: 'No active Publisher found. Ask admin to add one.' },
        { status: 400 }
      );
    }

    const pubMap = new Map(activePublishers.map((p) => [String(p._id), p]));
    const fallbackPub = activePublishers[0];
    const nowDate = new Date();
    const nowIso = nowDate.toISOString();

    let created = 0;
    let updated = 0;
    parentVideo.parts = parentVideo.parts || [];

    for (let i = 0; i < rawParts.length; i++) {
      const partInput = rawParts[i] || {};
      const partId = `${parentId}V${i + 1}`;
      const title = String(partInput.title || '').trim() || `${parentVideo.title} – Part ${i + 1}`;
      const fileUrl = String(partInput.fileUrl || '').trim();
      const duration = String(partInput.duration || '').trim();
      const thumbnailUrl = String(partInput.thumbnailUrl || '').trim();
      const assignVal = String(partInput.assignee || '__OPEN__');
      const isOpenPub = assignVal === '__OPEN__';
      const publisher = isOpenPub ? null : pubMap.get(assignVal) || fallbackPub;
      const publisherId = publisher ? String(publisher._id) : null;

      const existingChild = await Video.findOne({ videoId: partId });
      if (existingChild) {
        existingChild.title = title;
        existingChild.fileUrl = fileUrl;
        existingChild.duration = duration;
        existingChild.thumbnailUrl = thumbnailUrl;

        if (existingChild.status !== 'Published') {
          existingChild.stage = 'Publishing';
          existingChild.stageAssignments = { ...(existingChild.stageAssignments || {}) };
          existingChild.stageAcceptances = { ...(existingChild.stageAcceptances || {}) };

          const et = await Task.findOne({
            videoId: partId,
            stage: 'Publishing',
            status: { $ne: 'Completed' },
          });

          if (isOpenPub) {
            if (existingChild.status !== 'Open') {
              existingChild.assignedTo = null;
              existingChild.openForRole = 'Publisher';
              existingChild.status = 'Open';
              delete existingChild.stageAcceptances.Publishing;
              existingChild.stageAssignments.Publishing = {
                mode: 'open',
                role: 'Publisher',
                at: nowIso,
              };
              if (et) {
                et.assignedTo = null;
                et.assignmentMode = 'open';
                et.assignedRole = 'Publisher';
                et.acceptedBy = null;
                et.acceptedAt = null;
                et.status = 'Open';
                await et.save();
              } else {
                await Task.create({
                  videoId: partId,
                  stage: 'Publishing',
                  assignedTo: null,
                  assignedRole: 'Publisher',
                  assignmentMode: 'open',
                  status: 'Open',
                });
              }
            }
            await createLog({
              videoId: partId,
              action: 'Part updated & forwarded to All Publishers',
              by: currentUser.name,
              byUserId: currentUser.id,
              detail: 'Open to all Publishers for acceptance',
            });
          } else {
            if (existingChild.assignedTo !== publisherId || existingChild.status === 'Open') {
              existingChild.assignedTo = publisherId;
              existingChild.openForRole = null;
              existingChild.status = 'Pending';
              delete existingChild.stageAcceptances.Publishing;
              existingChild.stageAssignments.Publishing = {
                mode: 'single',
                userId: publisherId,
                userName: publisher!.name,
                at: nowIso,
              };
              if (et) {
                et.assignedTo = publisherId;
                et.assignmentMode = 'single';
                et.assignedRole = 'Publisher';
                et.acceptedBy = null;
                et.acceptedAt = null;
                et.status = 'Pending';
                await et.save();
              } else {
                await Task.create({
                  videoId: partId,
                  stage: 'Publishing',
                  assignedTo: publisherId,
                  assignedRole: 'Publisher',
                  assignmentMode: 'single',
                  status: 'Pending',
                });
              }
            }
            await createLog({
              videoId: partId,
              action: 'Part updated & forwarded to Publisher',
              by: currentUser.name,
              byUserId: currentUser.id,
              detail: `Assigned to ${publisher!.name}`,
            });
          }
          existingChild.markModified('stageAssignments');
          existingChild.markModified('stageAcceptances');
        }
        await existingChild.save();
        if (!parentVideo.parts.includes(partId)) parentVideo.parts.push(partId);
        updated++;
      } else {
        const childVideo = await Video.create({
          videoId: partId,
          title,
          fileUrl,
          duration,
          thumbnailUrl,
          type: 'Child',
          parentId,
          category: parentVideo.category || '',
          language: parentVideo.language || '',
          createdBy: currentUser.id,
          assignedTo: isOpenPub ? null : publisherId,
          openForRole: isOpenPub ? 'Publisher' : null,
          stage: 'Publishing',
          status: isOpenPub ? 'Open' : 'Pending',
          stageAssignments: {
            Publishing: isOpenPub
              ? { mode: 'open', role: 'Publisher', at: nowIso }
              : { mode: 'single', userId: publisherId, userName: publisher!.name, at: nowIso },
          },
          stageAcceptances: {},
          acceptanceHistory: [],
          reworkHistory: [],
          youtubeUrl: '',
          parts: [],
          history: [
            {
              userId: currentUser.id,
              userName: currentUser.name,
              action: 'Child video created from cutting',
              at: nowIso,
            },
          ],
        });

        if (!parentVideo.parts.includes(childVideo.videoId)) {
          parentVideo.parts.push(childVideo.videoId);
        }

        await Task.create({
          videoId: partId,
          stage: 'Publishing',
          assignedTo: isOpenPub ? null : publisherId,
          assignedRole: 'Publisher',
          assignmentMode: isOpenPub ? 'open' : 'single',
          status: isOpenPub ? 'Open' : 'Pending',
        });

        await createLog({
          videoId: partId,
          action: isOpenPub
            ? 'Child video created & forwarded to All Publishers'
            : 'Child video created & forwarded to Publisher',
          by: currentUser.name,
          byUserId: currentUser.id,
          detail: isOpenPub
            ? `Parent ${parentId} · open to all Publishers`
            : `Parent ${parentId} · assigned to ${publisher!.name}`,
        });
        created++;
      }
    }

    task.status = 'Completed';
    task.completedAt = nowDate;
    parentVideo.stage = 'Cutting';
    parentVideo.status = 'Completed';
    parentVideo.cuttingCompletedAt = nowIso;
    parentVideo.stageRemarks = stageRemarks;
    parentVideo.history = parentVideo.history || [];
    parentVideo.history.push({
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'Cutting completed',
      at: nowIso,
    });
    parentVideo.markModified('parts');

    await Promise.all([
      task.save(),
      parentVideo.save(),
      createLog({
        videoId: parentId,
        action: 'Cutting completed – parts forwarded to All Publishers',
        by: currentUser.name,
        byUserId: currentUser.id,
        detail: `${created} new, ${updated} updated`,
      }),
    ]);

    return NextResponse.json({
      created,
      updated,
      parentVideo: serializeVideoDoc(parentVideo.toObject()),
    });
  } catch (error) {
    console.error('submitCutPartsController error:', error);
    return NextResponse.json({ error: 'Failed to submit cut parts' }, { status: 500 });
  }
}
