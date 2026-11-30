'use client';

import React, { useState } from 'react';

interface EditingCheckingFormProps {
  stage: 'Editing' | 'Checking';
  initialOutputUrl?: string;
  initialRemarks?: string;
  isSubmitting: boolean;
  onSaveProgress: (payload: { outputUrl: string; stageRemarks?: string }) => Promise<void>;
  onComplete: (payload: { outputUrl: string; stageRemarks?: string }) => void;
  onSendRework?: (payload: { outputUrl: string; stageRemarks: string }) => void;
}

export default function EditingCheckingForm({
  stage,
  initialOutputUrl = '',
  initialRemarks = '',
  isSubmitting,
  onSaveProgress,
  onComplete,
  onSendRework,
}: EditingCheckingFormProps) {
  const isEditing = stage === 'Editing';
  const isChecking = stage === 'Checking';

  const [outputUrl, setOutputUrl] = useState(initialOutputUrl);
  const [stageRemarks, setStageRemarks] = useState(initialRemarks);

  const linkLabel = isEditing ? 'Path of the vdo' : 'Work file / output link';
  const linkPlaceholder = isEditing ? 'Enter path of the vdo' : 'Paste output link';

  return (
    <div className="mt-3">
      <div>
        <label className="block text-xs font-semibold text-[#47574e] mb-1">Work Status</label>
        <select
          defaultValue="In Progress"
          className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
        >
          <option value="In Progress">In Progress</option>
        </select>
      </div>

      <div className="mt-3">
        <label className="block text-xs font-semibold text-[#47574e] mb-1">{linkLabel}</label>
        <input
          value={outputUrl}
          onChange={(e) => setOutputUrl(e.target.value)}
          placeholder={linkPlaceholder}
          className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
        />
      </div>

      {!isEditing && (
        <div className="mt-3">
          <label className="block text-xs font-semibold text-[#47574e] mb-1">
            Remarks / Feedback
          </label>
          <textarea
            value={stageRemarks}
            onChange={(e) => setStageRemarks(e.target.value)}
            rows={3}
            placeholder="Enter review notes or mistake details if sending back for rework..."
            className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 mt-4">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() =>
            onSaveProgress({
              outputUrl,
              ...(isEditing ? {} : { stageRemarks }),
            })
          }
          className="w-full sm:w-auto rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] disabled:opacity-60 text-[#17231d] font-semibold text-[13px] px-3.5 py-2 transition-colors"
        >
          Save Progress
        </button>

        {isChecking ? (
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onComplete({ outputUrl, stageRemarks })}
              className="w-full sm:w-auto rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-[13px] px-3.5 py-2 transition-colors"
            >
              ✅ Approve & Assign to Cutting ➜
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onSendRework && onSendRework({ outputUrl, stageRemarks })}
              className="w-full sm:w-auto rounded-lg bg-[#c0392b] hover:bg-[#a52f23] disabled:opacity-60 text-white font-semibold text-[13px] px-3.5 py-2 transition-colors"
            >
              ↩ Send Back for Rework
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onComplete({ outputUrl })}
            className="w-full sm:w-auto rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-[13px] px-3.5 py-2 transition-colors"
          >
            Complete & Forward ➜
          </button>
        )}
      </div>
    </div>
  );
}
