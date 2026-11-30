'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Modal from '@/components/ui/Modal';
import StatusPill from '@/components/ui/StatusPill';
import PathOrLink from '@/components/ui/PathOrLink';
import StageAcceptancesBox from '@/components/videos/StageAcceptancesBox';
import ReworkRemarksBox from '@/components/videos/ReworkRemarksBox';
import AssignmentModal from '@/components/assignment/AssignmentModal';
import EditingCheckingForm from '@/components/tasks/EditingCheckingForm';
import PublishingForm from '@/components/tasks/PublishingForm';
import CuttingForm, { CutPartDraft } from '@/components/tasks/CuttingForm';
import api, { apiFetcher, extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { NEXT_STAGE_MAP, roleLabelPlural } from '@/lib/constants';
import {
  buildUsersMap,
  formatTaskAssigneeLabel,
  getTaskDoneTimestamp,
  getTaskRole,
  isTaskClosed,
  isTaskOpen,
} from '@/lib/workflowUtils';
import { AssignmentMode, ITask, IUser, IVideo, Role } from '@/types';

interface TaskDetailPayload {
  task: ITask;
  video: IVideo;
  videosMap: Record<string, IVideo>;
  users: IUser[];
}

interface TaskModalProps {
  taskId: string | null;
  initialTask?: ITask | null;
  initialVideo?: IVideo | null;
  initialVideosMap?: Record<string, IVideo>;
  initialUsers?: IUser[];
  onClose: () => void;
  onMutated: () => Promise<void> | void;
}

function TaskModalInner({
  taskId,
  initialTask = null,
  initialVideo = null,
  initialVideosMap,
  initialUsers,
  onClose,
  onMutated,
}: Omit<TaskModalProps, 'taskId'> & { taskId: string }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  // Only fetch /api/tasks/[taskId] when initialTask wasn't already supplied
  const shouldFetch = !initialTask;
  const { data: fetchedData, isLoading, refetch: refetchTask } = useQuery<TaskDetailPayload>({
    queryKey: queryKeys.taskDetail(taskId),
    queryFn: ({ signal }) => apiFetcher<TaskDetailPayload>(`/api/tasks/${taskId}`, signal),
    enabled: shouldFetch,
  });

  const [overrideTask, setOverrideTask] = useState<ITask | null>(null);
  const [overrideVideo, setOverrideVideo] = useState<IVideo | null>(null);
  const [adminAssigneeId, setAdminAssigneeId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [assignPrompt, setAssignPrompt] = useState<{
    type: 'complete' | 'rework';
    nextRole: Role;
    payload: { outputUrl?: string; stageRemarks?: string };
  } | null>(null);

  const task = overrideTask || initialTask || fetchedData?.task || null;
  const users = useMemo(
    () => initialUsers || fetchedData?.users || [],
    [initialUsers, fetchedData?.users]
  );
  const videosMap = useMemo(
    () => ({
      ...(initialVideosMap || {}),
      ...(fetchedData?.videosMap || {}),
      ...(initialVideo ? { [initialVideo.videoId]: initialVideo } : {}),
      ...(overrideVideo ? { [overrideVideo.videoId]: overrideVideo } : {}),
    }),
    [initialVideosMap, fetchedData?.videosMap, initialVideo, overrideVideo]
  );
  const video =
    overrideVideo ||
    initialVideo ||
    (task ? videosMap[task.videoId] : null) ||
    fetchedData?.video ||
    null;
  const usersMap = useMemo(() => buildUsersMap(users), [users]);

  const taskRole = task ? getTaskRole(task) : null;
  const open = task ? isTaskOpen(task) : false;
  const closed = task ? isTaskClosed(task) : false;
  const isOwner = Boolean(task && user && task.assignedTo === user._id);
  const isAdmin = user?.role === 'Admin';
  const canAccept = Boolean(open && user && taskRole && user.role === taskRole);
  const canAct = Boolean(task && !open && !closed && (isOwner || isAdmin));

  const acceptedUser = task?.acceptedBy ? usersMap[task.acceptedBy] : null;
  const roleUsers = taskRole ? users.filter((u) => u.active && u.role === taskRole) : [];
  const effectiveAdminAssigneeId = adminAssigneeId || roleUsers[0]?._id || '';

  const handleAccept = async () => {
    if (!task || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await api.post<{ task: ITask; video: IVideo }>(`/api/tasks/${task._id}/accept`);
      setOverrideTask(res.data.task);
      setOverrideVideo(res.data.video);
      showToast(`Accepted ${res.data.video.videoId} for ${res.data.task.stage}`);
      void onMutated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not accept task'), 'error');
      void onMutated();
      if (shouldFetch) void refetchTask();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminAssign = async () => {
    if (!task || !effectiveAdminAssigneeId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await api.post<{ task: ITask; video: IVideo }>(`/api/tasks/${task._id}/assign`, {
        assigneeId: effectiveAdminAssigneeId,
      });
      setOverrideTask(res.data.task);
      setOverrideVideo(res.data.video);
      showToast(`Assigned to ${usersMap[effectiveAdminAssigneeId]?.name || 'employee'}`);
      void onMutated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Assignment failed'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveProgress = async (payload: Record<string, unknown>) => {
    if (!task || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await api.patch(`/api/tasks/${task._id}/progress`, payload);
      onClose();
      showToast('Progress saved');
      void onMutated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save progress'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompletePublishing = async (payload: Record<string, unknown>) => {
    if (!task || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await api.post(`/api/tasks/${task._id}/complete`, payload);
      onClose();
      showToast('Video published');
      void onMutated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to publish video'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmAssignment = async (assignment: {
    mode: AssignmentMode;
    assigneeId?: string;
  }) => {
    if (!task || !assignPrompt || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (assignPrompt.type === 'rework') {
        await api.post(`/api/tasks/${task._id}/rework`, {
          ...assignPrompt.payload,
          remark: assignPrompt.payload.stageRemarks || '',
          assignment,
        });
        showToast(
          assignment.mode === 'open'
            ? 'Sent back to all Editors for rework'
            : `Sent back to ${usersMap[assignment.assigneeId || '']?.name || 'Editor'} for rework`
        );
      } else {
        await api.post(`/api/tasks/${task._id}/complete`, {
          ...assignPrompt.payload,
          assignment,
        });
        showToast(
          assignment.mode === 'open'
            ? `Forwarded to all ${roleLabelPlural(assignPrompt.nextRole)}`
            : `Forwarded to ${usersMap[assignment.assigneeId || '']?.name || assignPrompt.nextRole}`
        );
      }
      setAssignPrompt(null);
      onClose();
      void onMutated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to forward task'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitCutParts = async (payload: {
    partCount: number;
    stageRemarks: string;
    parts: CutPartDraft[];
  }) => {
    if (!task || !video || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await api.post<{ created: number; updated: number }>('/api/parts', {
        taskId: task._id,
        parentId: video.videoId,
        partCount: payload.partCount,
        stageRemarks: payload.stageRemarks,
        parts: payload.parts,
      });
      onClose();
      showToast(
        `✅ ${res.data.created} parts created, ${res.data.updated} updated — forwarded to all Publishers`
      );
      void onMutated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save cut parts'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (assignPrompt && video) {
    return (
      <AssignmentModal
        open
        onClose={() => setAssignPrompt(null)}
        videoLabel={video.videoId}
        nextRole={assignPrompt.nextRole}
        users={users}
        isSubmitting={isSubmitting}
        onConfirm={handleConfirmAssignment}
      />
    );
  }

  return (
    <Modal open onClose={onClose} maxWidthClass="max-w-[700px]">
      {(isLoading && !task) || !task || !video ? (
        <div className="py-10 text-center text-sm text-[#67766e]">Loading task...</div>
      ) : (
        <div>
          <h3 className="text-lg font-bold text-[#17231d]">Task · {video.videoId}</h3>
          <p className="text-sm text-[#67766e] mt-0.5">
            {video.title} · <b className="text-[#16734c]">{task.stage}</b>
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 my-3">
            <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] p-2.5">
              <small className="block text-[11px] text-[#67766e]">Current Stage</small>
              <b className="block text-[13px] mt-0.5">{video.stage}</b>
            </div>
            <div className="rounded-lg bg-[#f7faf8] border border-[#e4eae6] p-2.5">
              <small className="block text-[11px] text-[#67766e]">Task Status</small>
              <div className="mt-1">
                <StatusPill
                  status={task.status}
                  openRole={open ? taskRole : null}
                  isRework={task.isRework}
                />
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-lg bg-[#f7faf8] border border-[#e4eae6] p-2.5">
              <small className="block text-[11px] text-[#67766e]">Assigned To</small>
              <b className="block text-[13px] mt-0.5 break-words">
                {formatTaskAssigneeLabel(task, usersMap)}
              </b>
            </div>
          </div>

          <StageAcceptancesBox video={video} videosMap={videosMap} />
          <ReworkRemarksBox video={video} videosMap={videosMap} usersMap={usersMap} task={task} />

          {(video.category ||
            video.language ||
            video.shootDate ||
            video.fileUrl ||
            (video.outputUrl && task.stage !== 'Publishing') ||
            video.thumbnailUrl ||
            video.stageRemarks ||
            video.remarks) && (
            <dl className="rounded-[10px] bg-[#f8faf9] border border-[#e4eae6] divide-y divide-[#e8eeea] my-3 text-[13px]">
              {(video.category || video.language || video.shootDate) && (
                <div className="px-3 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Video Info</dt>
                  <dd className="min-w-0 text-[#17231d] break-words">
                    {[
                      video.category ? `Category: ${video.category}` : '',
                      video.language ? `Language: ${video.language}` : '',
                      video.shootDate ? `Shooting Date: ${video.shootDate}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </dd>
                </div>
              )}
              {video.fileUrl && (
                <div className="px-3 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Source Video File</dt>
                  <dd className="min-w-0 break-all">
                    <PathOrLink value={video.fileUrl} linkText="▶ Open link" />
                  </dd>
                </div>
              )}
              {video.outputUrl && task.stage !== 'Publishing' && (
                <div className="px-3 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Path of Video / Output</dt>
                  <dd className="min-w-0 break-all">
                    <PathOrLink value={video.outputUrl} linkText="▶ Open output" />
                  </dd>
                </div>
              )}
              {video.thumbnailUrl && (
                <div className="px-3 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Thumbnail</dt>
                  <dd className="min-w-0 break-all">
                    <PathOrLink value={video.thumbnailUrl} linkText="Open thumbnail" />
                  </dd>
                </div>
              )}
              {(video.stageRemarks || video.remarks) && (
                <div className="px-3 py-2.5 grid grid-cols-1 sm:grid-cols-[155px_1fr] gap-1 sm:gap-3 items-baseline">
                  <dt className="text-xs font-semibold text-[#4f6057]">Remarks</dt>
                  <dd className="min-w-0 text-[#17231d] break-words">
                    {video.stageRemarks || video.remarks}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {open ? (
            canAccept ? (
              <div className="rounded-[10px] bg-[#eef5ff] border border-[#bdd4fb] p-3.5 my-3.5">
                <b className="text-[13.5px]">
                  🌐 Forwarded to All {roleLabelPlural(taskRole)}
                </b>
                <p className="text-xs text-[#67766e] mt-1">
                  {task.isRework ? 'Sent back for rework. ' : ''}Accept this video for{' '}
                  <b>{task.stage}</b> to unlock work entry and forward it to the next stage.
                </p>
                <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap gap-2 mt-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-[13px] px-4 py-2 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleAccept}
                    className="w-full sm:w-auto rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-[13px] px-4 py-2 transition-colors"
                  >
                    {isSubmitting ? 'Accepting...' : `✅ Accept for ${task.stage}`}
                  </button>
                </div>
              </div>
            ) : isAdmin ? (
              <div className="rounded-[10px] bg-[#eef5ff] border border-[#bdd4fb] p-3.5 my-3.5">
                <b className="text-[13.5px]">
                  🌐 Open Task · Waiting for {taskRole} Acceptance
                </b>
                <p className="text-xs text-[#67766e] mt-1">
                  Visible to all active {roleLabelPlural(taskRole)}. Anyone in that role can accept
                  it, or you can assign it directly:
                </p>
                {roleUsers.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    <select
                      value={effectiveAdminAssigneeId}
                      onChange={(e) => setAdminAssigneeId(e.target.value)}
                      className="flex-1 min-w-[180px] rounded-lg border border-[#dce5df] bg-white px-3 py-2 text-[13px] outline-none"
                    >
                      {roleUsers.map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleAdminAssign}
                      className="rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-xs px-3 py-2 transition-colors"
                    >
                      Assign to Employee
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-[10px] bg-[#eef5ff] border border-[#bdd4fb] p-3.5 my-3.5">
                <b className="text-[13.5px]">🌐 Open Task</b>
                <p className="text-xs text-[#67766e] mt-1">
                  Waiting for an active {taskRole} to accept this video.
                </p>
              </div>
            )
          ) : (
            acceptedUser && (
              <div className="rounded-[10px] bg-[#e8f5ee] border border-[#addbc1] px-3.5 py-2.5 my-3 text-[#145638] text-[13px]">
                ✓ Accepted for <b>{task.stage}</b> by <b>{acceptedUser.name}</b>
                {task.acceptedAt && (
                  <span className="text-xs"> ({new Date(task.acceptedAt).toLocaleString()})</span>
                )}
              </div>
            )
          )}

          {closed && (
            <div className="rounded-[10px] bg-[#f4f8f5] border border-[#dce6df] px-3.5 py-2.5 my-3 text-[#374c40] text-[13px] flex flex-wrap items-center justify-between gap-2">
              <div>
                {task.stage === 'Checking' && task.status === 'Rework' ? (
                  <>
                    ↩ <b>Sent back for rework</b>
                  </>
                ) : (
                  <>
                    ✅ <b>{task.stage} task completed</b>
                  </>
                )}{' '}
                on <b>{new Date(getTaskDoneTimestamp(task)).toLocaleString()}</b>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-1.5 transition-colors"
              >
                Close
              </button>
            </div>
          )}

          {canAct && (
            <>
              {task.stage === 'Cutting' && (
                <CuttingForm
                  video={video}
                  videosMap={videosMap}
                  users={users}
                  isSubmitting={isSubmitting}
                  onCancel={onClose}
                  onSaveProgress={(remarks) => handleSaveProgress({ stageRemarks: remarks })}
                  onSubmitParts={handleSubmitCutParts}
                />
              )}

              {task.stage === 'Publishing' && (
                <PublishingForm
                  video={video}
                  isSubmitting={isSubmitting}
                  onSaveProgress={(payload) => handleSaveProgress(payload)}
                  onMarkPublished={(payload) => handleCompletePublishing(payload)}
                />
              )}

              {(task.stage === 'Editing' || task.stage === 'Checking') && (
                <EditingCheckingForm
                  stage={task.stage}
                  initialOutputUrl={video.outputUrl || ''}
                  initialRemarks={video.stageRemarks || ''}
                  isSubmitting={isSubmitting}
                  onSaveProgress={(payload) => handleSaveProgress(payload)}
                  onComplete={(payload) => {
                    const nextInfo = NEXT_STAGE_MAP[task.stage];
                    if (nextInfo) {
                      setAssignPrompt({
                        type: 'complete',
                        nextRole: nextInfo.role,
                        payload,
                      });
                    }
                  }}
                  onSendRework={(payload) => {
                    setAssignPrompt({
                      type: 'rework',
                      nextRole: 'Editor',
                      payload,
                    });
                  }}
                />
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function TaskModal({ taskId, ...rest }: TaskModalProps) {
  if (!taskId) return null;
  return <TaskModalInner key={taskId} taskId={taskId} {...rest} />;
}
