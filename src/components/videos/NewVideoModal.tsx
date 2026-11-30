'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Modal from '@/components/ui/Modal';
import AssignmentModal from '@/components/assignment/AssignmentModal';
import api, { extractErrorMessage } from '@/lib/api';
import { LANGUAGE_PRESETS } from '@/lib/constants';
import { useToast } from '@/context/ToastContext';
import { AssignmentMode, IUser } from '@/types';

interface NewVideoModalProps {
  open: boolean;
  onClose: () => void;
  users: IUser[];
  onCreated: () => Promise<void> | void;
}

function NewVideoModalInner({ onClose, users, onCreated }: Omit<NewVideoModalProps, 'open'>) {
  const { showToast } = useToast();
  const [videoId, setVideoId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [shootDate, setShootDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [language, setLanguage] = useState('');
  const [showAssign, setShowAssign] = useState(false);

  const createVideoMutation = useMutation({
    mutationFn: async (assignment: { mode: AssignmentMode; assigneeId?: string }) => {
      await api.post('/api/videos', {
        videoId,
        title: title.trim(),
        category: category.trim(),
        shootDate,
        language: language.trim(),
        assignment,
      });
      return assignment;
    },
    onSuccess: (assignment) => {
      setShowAssign(false);
      onClose();
      showToast(
        assignment.mode === 'open'
          ? `Video ${videoId} forwarded to all Editors`
          : `Video ${videoId} assigned to Editor`
      );
      void onCreated();
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'Failed to create video'), 'error');
    },
  });

  const isSubmitting = createVideoMutation.isPending;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = videoId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleanedId) {
      showToast('Video ID is required', 'error');
      return;
    }
    if (!title.trim()) {
      showToast('Video Name is required', 'error');
      return;
    }
    setVideoId(cleanedId);
    setShowAssign(true);
  };

  const handleConfirmAssignment = (assignment: {
    mode: AssignmentMode;
    assigneeId?: string;
  }) => {
    if (createVideoMutation.isPending) return;
    createVideoMutation.mutate(assignment);
  };

  if (showAssign) {
    return (
      <AssignmentModal
        open
        onClose={() => setShowAssign(false)}
        videoLabel={videoId}
        nextRole="Editor"
        users={users}
        isSubmitting={isSubmitting}
        onConfirm={handleConfirmAssignment}
      />
    );
  }

  return (
    <Modal open onClose={onClose}>
      <h3 className="text-lg font-bold text-[#17231d]">Add New Main Video</h3>
      <p className="text-xs text-[#67766e] mt-1 mb-4">
        Parts created later will automatically be named using this Video ID (e.g.{' '}
        <b>201NSV1</b>, <b>201NSV2</b>).
      </p>

      <form onSubmit={handleFormSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#47574e] mb-1">
            Video ID * <span className="font-normal text-[#67766e]">(e.g. 201NS)</span>
          </label>
          <input
            required
            value={videoId}
            onChange={(e) => setVideoId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            placeholder="e.g. 201NS"
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[16px] font-bold tracking-wider outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Video Name *</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Drip Irrigation Tutorial"
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Category</label>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Agriculture / Product"
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Shooting Date</label>
          <input
            type="date"
            value={shootDate}
            onChange={(e) => setShootDate(e.target.value)}
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Language</label>
          <input
            list="languagePresets"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            placeholder="e.g. Marathi / Hindi / English"
            className="w-full rounded-lg border border-[#d9e3dd] px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
          <datalist id="languagePresets">
            {LANGUAGE_PRESETS.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </div>

        <div className="sm:col-span-2 flex flex-col-reverse sm:flex-row sm:flex-wrap gap-2 mt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-[13px] px-4 py-2 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="w-full sm:w-auto rounded-lg bg-[#16734c] hover:bg-[#105d3c] text-white font-semibold text-[13px] px-4 py-2 transition-colors"
          >
            Continue to Assignment ➜
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function NewVideoModal({ open, ...rest }: NewVideoModalProps) {
  if (!open) return null;
  return <NewVideoModalInner {...rest} />;
}
