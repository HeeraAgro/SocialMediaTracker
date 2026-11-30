'use client';

import React, { useState } from 'react';
import Modal from '@/components/ui/Modal';
import { roleLabelPlural } from '@/lib/constants';
import { AssignmentMode, IUser, Role } from '@/types';

interface AssignmentModalProps {
  open: boolean;
  onClose: () => void;
  videoLabel: string;
  nextRole: Role;
  users: IUser[];
  isSubmitting?: boolean;
  onConfirm: (result: { mode: AssignmentMode; assigneeId?: string }) => Promise<void> | void;
}

function AssignmentModalInner({
  onClose,
  videoLabel,
  nextRole,
  users,
  isSubmitting = false,
  onConfirm,
}: Omit<AssignmentModalProps, 'open'>) {
  const activeRoleUsers = users.filter((u) => u.active && u.role === nextRole);
  const [mode, setMode] = useState<AssignmentMode>('single');
  const [assigneeId, setAssigneeId] = useState<string>(activeRoleUsers[0]?._id || '');

  const plural = roleLabelPlural(nextRole);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (mode === 'open') {
      await onConfirm({ mode: 'open' });
    } else {
      const targetId = assigneeId || activeRoleUsers[0]?._id;
      if (!targetId) return;
      await onConfirm({ mode: 'single', assigneeId: targetId });
    }
  };

  return (
    <Modal open onClose={onClose} maxWidthClass="max-w-[540px]">
      <h3 className="text-lg font-bold text-[#17231d]">Assign / Forward to {nextRole}</h3>
      <p className="text-[13px] text-[#67766e] mt-1">
        Choose how to forward <b>{videoLabel}</b> to the {nextRole} stage.
      </p>

      {activeRoleUsers.length === 0 ? (
        <div className="my-4 rounded-lg bg-[#fdebea] border border-[#f0b9b6] p-3 text-sm text-[#a23d38]">
          No active {nextRole} users found. Ask Admin to add one first.
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="grid gap-2.5 my-4">
            <div
              onClick={() => setMode('single')}
              className={`border-2 rounded-[10px] p-3.5 cursor-pointer transition-colors ${
                mode === 'single'
                  ? 'border-[#16734c] bg-[#f5fbf7]'
                  : 'border-[#e4eae6] bg-white hover:border-[#cdd8d1]'
              }`}
            >
              <div className="flex items-start gap-2.5 font-bold text-sm text-[#17231d]">
                <input
                  type="radio"
                  name="assignMode"
                  checked={mode === 'single'}
                  onChange={() => setMode('single')}
                  className="w-4 h-4 mt-0.5 shrink-0 accent-[#16734c]"
                />
                <span>👤 Assign to Single {nextRole}</span>
              </div>
              <p className="text-xs text-[#67766e] mt-1 ml-6">
                Send directly to one specific employee.
              </p>
              <div
                className={`mt-2.5 ml-0 sm:ml-6 transition-opacity ${
                  mode === 'single' ? 'opacity-100' : 'opacity-50'
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                <label className="block text-xs font-semibold text-[#47574e] mb-1">
                  Select {nextRole} *
                </label>
                <select
                  value={assigneeId}
                  disabled={mode !== 'single'}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#5fa382]"
                >
                  {activeRoleUsers.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              onClick={() => setMode('open')}
              className={`border-2 rounded-[10px] p-3.5 cursor-pointer transition-colors ${
                mode === 'open'
                  ? 'border-[#16734c] bg-[#f5fbf7]'
                  : 'border-[#e4eae6] bg-white hover:border-[#cdd8d1]'
              }`}
            >
              <div className="flex items-start gap-2.5 font-bold text-sm text-[#17231d]">
                <input
                  type="radio"
                  name="assignMode"
                  checked={mode === 'open'}
                  onChange={() => setMode('open')}
                  className="w-4 h-4 mt-0.5 shrink-0 accent-[#16734c]"
                />
                <span>🌐 Forward to All {plural} (Open to Accept)</span>
              </div>
              <p className="text-xs text-[#67766e] mt-1 ml-6">
                Visible to all {activeRoleUsers.length} active {plural}. Whoever wants can accept
                this video, enter their work, and send forward.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap gap-2 mt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-[13px] px-4 py-2 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-[13px] px-4 py-2 transition-colors"
            >
              {isSubmitting ? 'Forwarding...' : 'Confirm & Forward ➜'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default function AssignmentModal({ open, ...rest }: AssignmentModalProps) {
  if (!open) return null;
  return <AssignmentModalInner {...rest} />;
}
