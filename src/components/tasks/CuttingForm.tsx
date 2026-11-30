'use client';

import React, { useMemo, useState } from 'react';
import { IUser, IVideo } from '@/types';

export interface CutPartDraft {
  title: string;
  duration: string;
  fileUrl: string;
  thumbnailUrl: string;
  assignee: string;
}

interface CuttingFormProps {
  video: IVideo;
  videosMap: Record<string, IVideo>;
  users: IUser[];
  isSubmitting: boolean;
  onCancel: () => void;
  onSaveProgress: (stageRemarks: string) => Promise<void>;
  onSubmitParts: (payload: {
    partCount: number;
    stageRemarks: string;
    parts: CutPartDraft[];
  }) => Promise<void>;
}

export default function CuttingForm({
  video,
  videosMap,
  users,
  isSubmitting,
  onCancel,
  onSaveProgress,
  onSubmitParts,
}: CuttingFormProps) {
  const publishers = useMemo(
    () => users.filter((u) => u.active && u.role === 'Publisher'),
    [users]
  );

  const existingPartsList = video.parts || [];
  const allExistingOpen =
    existingPartsList.length > 0 &&
    existingPartsList.every((pid) => videosMap[pid]?.status === 'Open');

  const initialCount = existingPartsList.length || 2;
  const initialBulk = allExistingOpen ? '__OPEN__' : publishers[0]?._id || '__OPEN__';

  const makeInitialPart = (idx: number, bulkVal: string): CutPartDraft => {
    const partId = `${video.videoId}V${idx + 1}`;
    const existing = videosMap[partId];
    let assignVal = bulkVal;
    if (existing) {
      assignVal =
        existing.status === 'Open' ||
        (!existing.assignedTo && existing.openForRole === 'Publisher')
          ? '__OPEN__'
          : existing.assignedTo || bulkVal;
    }
    return {
      title: existing?.title || `${video.title} – Part ${idx + 1}`,
      duration: existing?.duration || '',
      fileUrl: existing?.fileUrl || '',
      thumbnailUrl: existing?.thumbnailUrl || '',
      assignee: assignVal,
    };
  };

  const [partCount, setPartCount] = useState<number>(initialCount);
  const [bulkPublisher, setBulkPublisher] = useState<string>(initialBulk);
  const [drafts, setDrafts] = useState<Record<number, CutPartDraft>>(() => {
    const init: Record<number, CutPartDraft> = {};
    for (let i = 0; i < initialCount; i++) {
      init[i] = makeInitialPart(i, initialBulk);
    }
    return init;
  });
  const [stageRemarks, setStageRemarks] = useState(video.stageRemarks || '');

  const getPart = (i: number): CutPartDraft => drafts[i] || makeInitialPart(i, bulkPublisher);

  const updatePartField = (i: number, field: keyof CutPartDraft, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [i]: { ...getPart(i), [field]: value },
    }));
  };

  const handleBulkChange = (pubVal: string) => {
    setBulkPublisher(pubVal);
    setDrafts((prev) => {
      const next: Record<number, CutPartDraft> = { ...prev };
      for (let i = 0; i < partCount; i++) {
        next[i] = { ...getPart(i), assignee: pubVal };
      }
      return next;
    });
  };

  const handleCountChange = (val: number) => {
    const clamped = Math.max(1, Math.min(30, Number(val) || 1));
    setPartCount(clamped);
    setDrafts((prev) => {
      const next: Record<number, CutPartDraft> = { ...prev };
      for (let i = 0; i < clamped; i++) {
        if (!next[i]) next[i] = makeInitialPart(i, bulkPublisher);
      }
      return next;
    });
  };

  const handleSubmit = async () => {
    const parts: CutPartDraft[] = [];
    for (let i = 0; i < partCount; i++) {
      parts.push(getPart(i));
    }
    await onSubmitParts({ partCount, stageRemarks, parts });
  };

  return (
    <div className="mt-3">
      <div className="border-2 border-[#b7dec7] rounded-xl bg-[#f4faf6] p-3 sm:p-4">
        <div className="flex items-center gap-2.5 mb-1">
          <span className="text-[22px]">✂</span>
          <div>
            <b className="text-[15px] text-[#17231d]">Video Part Generator</b>
            <div className="text-xs text-[#67766e]">
              Parent ID:{' '}
              <code className="bg-[#d4edda] px-1.5 py-0.5 rounded text-[#155724] font-bold">
                {video.videoId}
              </code>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#67766e] my-2.5">
          Parts are auto-named <b>{video.videoId}V1</b>, <b>{video.videoId}V2</b>, … Add thumbnail
          & assign each part to a single Publisher or forward to all Publishers.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-3.5 items-end">
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-[#47574e] mb-1">
              How many parts?
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={partCount}
              onChange={(e) => handleCountChange(Number(e.target.value))}
              className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-base font-bold text-center outline-none focus:border-[#5fa382]"
            />
          </div>

          <div className="sm:col-span-8">
            <label className="block text-xs font-semibold text-[#47574e] mb-1">
              Assign / forward all parts to Publisher
            </label>
            {publishers.length ? (
              <select
                value={bulkPublisher}
                onChange={(e) => handleBulkChange(e.target.value)}
                className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#5fa382]"
              >
                <option value="__OPEN__">🌐 Forward All to All Publishers (Open to Accept)</option>
                <option value="" disabled>
                  ── Single Publisher ──
                </option>
                {publishers.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="inline-flex rounded-full bg-[#fdebea] text-[#a23d38] px-2.5 py-1 text-xs font-semibold">
                No active Publisher
              </span>
            )}
          </div>
        </div>

        <div className="mb-3">
          <div className="text-xs text-[#67766e] mb-1.5">Preview of part IDs:</div>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: partCount }, (_, i) => (
              <span
                key={i}
                className="bg-[#155724] text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold"
              >
                {video.videoId}V{i + 1}
              </span>
            ))}
          </div>
        </div>

        <div className="grid gap-2.5 max-h-[340px] overflow-y-auto pr-1">
          {Array.from({ length: partCount }, (_, i) => {
            const partId = `${video.videoId}V${i + 1}`;
            const existing = videosMap[partId];
            const part = getPart(i);

            return (
              <div key={partId} className="rounded-[10px] border border-[#e4eae6] bg-white p-3">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="bg-[#16734c] text-white px-2.5 py-1 rounded-full text-xs font-bold">
                    ✂ {partId}
                  </span>
                  {existing ? (
                    <span className="inline-flex rounded-full bg-[#e8f5ee] text-[#16734c] px-2.5 py-0.5 text-[11px] font-semibold">
                      Already created
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-[#fff4dc] text-[#8f5e08] px-2.5 py-0.5 text-[11px] font-semibold">
                      New
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#47574e] mb-1">
                      Part Title
                    </label>
                    <input
                      value={part.title}
                      onChange={(e) => updatePartField(i, 'title', e.target.value)}
                      placeholder={`Part ${i + 1} title`}
                      className="w-full rounded-lg border border-[#d9e3dd] bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#47574e] mb-1">
                      Duration (e.g. 60s)
                    </label>
                    <input
                      value={part.duration}
                      onChange={(e) => updatePartField(i, 'duration', e.target.value)}
                      placeholder="e.g. 1 min 20 sec"
                      className="w-full rounded-lg border border-[#d9e3dd] bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#47574e] mb-1">
                      Video File / Drive Link
                    </label>
                    <input
                      value={part.fileUrl}
                      onChange={(e) => updatePartField(i, 'fileUrl', e.target.value)}
                      placeholder={`Paste link for ${partId}`}
                      className="w-full rounded-lg border border-[#d9e3dd] bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#47574e] mb-1">
                      🖼 Thumbnail Image Link
                    </label>
                    <input
                      value={part.thumbnailUrl}
                      onChange={(e) => updatePartField(i, 'thumbnailUrl', e.target.value)}
                      placeholder={`Paste thumbnail link for ${partId}`}
                      className="w-full rounded-lg border border-[#d9e3dd] bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#47574e] mb-1">
                      Assign / Forward to Publisher *
                    </label>
                    {publishers.length ? (
                      <select
                        value={part.assignee}
                        onChange={(e) => updatePartField(i, 'assignee', e.target.value)}
                        className="w-full rounded-lg border border-[#d9e3dd] bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
                      >
                        <option value="__OPEN__">🌐 Forward to All Publishers (Open)</option>
                        <option value="" disabled>
                          ── Single Publisher ──
                        </option>
                        {publishers.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="inline-flex rounded-full bg-[#fdebea] text-[#a23d38] px-2.5 py-1 text-xs font-semibold">
                        No Publisher active
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap gap-2 mt-3.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="w-full sm:w-auto rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-[13px] px-4 py-2 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting || publishers.length === 0}
            onClick={handleSubmit}
            className="w-full sm:w-auto rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-[13px] px-4 py-2 transition-colors"
          >
            {isSubmitting ? 'Saving Parts...' : '✅ Save Parts & Forward to Publisher'}
          </button>
        </div>
      </div>

      <div className="mt-3">
        <label className="block text-xs font-semibold text-[#47574e] mb-1">
          Cutter&apos;s Remarks
        </label>
        <textarea
          rows={2}
          value={stageRemarks}
          onChange={(e) => setStageRemarks(e.target.value)}
          className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
        />
      </div>

      <div className="mt-2.5">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onSaveProgress(stageRemarks)}
          className="w-full sm:w-auto rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] disabled:opacity-60 text-[#17231d] font-semibold text-[13px] px-3.5 py-2 transition-colors"
        >
          💾 Save Progress Only
        </button>
      </div>
    </div>
  );
}
