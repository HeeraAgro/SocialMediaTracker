'use client';

import React, { useState } from 'react';
import { IVideo } from '@/types';

interface PublishingFormProps {
  video: IVideo;
  isSubmitting: boolean;
  onSaveProgress: (payload: {
    publishTitle: string;
    channelName: string;
    publishDate: string;
    scheduledDate: string;
    outputUrl: string;
  }) => Promise<void>;
  onMarkPublished: (payload: {
    publishTitle: string;
    channelName: string;
    publishDate: string;
    scheduledDate: string;
    outputUrl: string;
  }) => Promise<void>;
}

export default function PublishingForm({
  video,
  isSubmitting,
  onSaveProgress,
  onMarkPublished,
}: PublishingFormProps) {
  const [publishTitle, setPublishTitle] = useState(video.publishTitle || video.title || '');
  const [channelName, setChannelName] = useState(video.channelName || '');
  const [publishDate, setPublishDate] = useState(
    video.publishDate || new Date().toISOString().slice(0, 10)
  );
  const [scheduledDate, setScheduledDate] = useState(video.scheduledDate || '');
  const [outputUrl, setOutputUrl] = useState(video.youtubeUrl || video.outputUrl || '');

  const payload = {
    publishTitle,
    channelName,
    publishDate,
    scheduledDate,
    outputUrl,
  };

  return (
    <div className="mt-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Work Status</label>
          <select
            defaultValue="In Progress"
            className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382]"
          >
            <option value="In Progress">In Progress</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Title</label>
          <input
            value={publishTitle}
            onChange={(e) => setPublishTitle(e.target.value)}
            placeholder="Enter publish title"
            className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Channel Name</label>
          <input
            value={channelName}
            onChange={(e) => setChannelName(e.target.value)}
            placeholder="Enter channel name"
            className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">
            Date of Publish
          </label>
          <input
            type="date"
            value={publishDate}
            onChange={(e) => setPublishDate(e.target.value)}
            className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47574e] mb-1">
            Scheduled Date <span className="font-normal text-[#67766e]">(Optional)</span>
          </label>
          <input
            type="date"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
            className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#47574e] mb-1">Publish Link</label>
          <input
            value={outputUrl}
            onChange={(e) => setOutputUrl(e.target.value)}
            placeholder="Paste publish link"
            className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap gap-2 mt-4">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onSaveProgress(payload)}
          className="w-full sm:w-auto rounded-lg bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] disabled:opacity-60 text-[#17231d] font-semibold text-[13px] px-3.5 py-2 transition-colors"
        >
          Save Progress
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onMarkPublished(payload)}
          className="w-full sm:w-auto rounded-lg bg-[#16734c] hover:bg-[#105d3c] disabled:opacity-60 text-white font-semibold text-[13px] px-3.5 py-2 transition-colors"
        >
          ✅ Mark as Published
        </button>
      </div>
    </div>
  );
}
