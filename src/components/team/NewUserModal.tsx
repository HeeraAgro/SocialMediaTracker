'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Modal from '@/components/ui/Modal';
import api, { extractErrorMessage } from '@/lib/api';
import { EMPLOYEE_ROLES } from '@/lib/constants';
import { useToast } from '@/context/ToastContext';
import { IUser, Role } from '@/types';

interface NewUserModalProps {
  open: boolean;
  editingUser?: IUser | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

function UserFormModalInner({
  editingUser = null,
  onClose,
  onSaved,
}: Omit<NewUserModalProps, 'open'>) {
  const { showToast } = useToast();
  const isEdit = Boolean(editingUser);

  const [name, setName] = useState(editingUser?.name || '');
  const [email, setEmail] = useState(editingUser?.email || '');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState(editingUser?.phone || '');
  const [role, setRole] = useState<Role | ''>(editingUser?.role || '');
  const [employeeId, setEmployeeId] = useState(editingUser?.employeeId || '');
  const [joiningDate, setJoiningDate] = useState(editingUser?.joiningDate || '');
  const [active, setActive] = useState(editingUser ? editingUser.active : true);

  const saveUserMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      if (isEdit && editingUser) {
        await api.put(`/api/users/${editingUser._id}`, payload);
      } else {
        await api.post('/api/users', { ...payload, password });
      }
    },
    onSuccess: () => {
      onClose();
      showToast(isEdit ? 'Employee updated successfully' : 'Employee created successfully');
      void onSaved();
    },
    onError: (err) => {
      showToast(
        extractErrorMessage(err, isEdit ? 'Failed to update employee' : 'Failed to create employee'),
        'error'
      );
    },
  });

  const isSubmitting = saveUserMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saveUserMutation.isPending) return;
    if (role === 'Shooting' && !employeeId.trim()) {
      showToast('Employee ID is required for Shooting role', 'error');
      return;
    }

    const payload: Record<string, unknown> = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      role,
      employeeId: role === 'Shooting' ? employeeId.trim().toUpperCase() : '',
      joiningDate,
      active,
    };
    if (password) {
      payload.password = password;
    }

    saveUserMutation.mutate(payload);
  };

  return (
    <Modal open onClose={onClose}>
      <h3 className="text-lg font-bold text-[#17231d] mb-3">
        {isEdit ? `Edit Employee · ${editingUser?.name}` : 'Add New Employee'}
      </h3>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Full Name *</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Email *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">
            {isEdit ? 'New Password (optional)' : 'Password *'}
          </label>
          <input
            type="password"
            required={!isEdit}
            minLength={isEdit && !password ? undefined : 6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isEdit ? 'Leave blank to keep existing' : 'Min 6 characters'}
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Phone Number</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Role *</label>
          <select
            required
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
          >
            <option value="">Select role</option>
            {EMPLOYEE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {role === 'Shooting' && (
          <div>
            <label className="block text-xs font-semibold text-[#47574e] mb-1">
              Shooting Employee ID *
            </label>
            <input
              required
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
              placeholder="e.g. NS"
              className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
            />
          </div>
        )}

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Joining Date</label>
          <input
            type="date"
            value={joiningDate}
            onChange={(e) => setJoiningDate(e.target.value)}
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#47574e] cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="w-4 h-4 accent-[#16734c]"
            />
            Account Active
          </label>
        </div>

        <div className="sm:col-span-2 flex flex-col-reverse sm:flex-row sm:flex-wrap gap-2 mt-2">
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
            {isSubmitting
              ? isEdit
                ? 'Saving...'
                : 'Creating...'
              : isEdit
                ? 'Save Changes'
                : 'Create Employee'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function NewUserModal({ open, editingUser = null, ...rest }: NewUserModalProps) {
  if (!open) return null;
  return (
    <UserFormModalInner
      key={editingUser?._id || 'new'}
      editingUser={editingUser}
      {...rest}
    />
  );
}
