'use client';

import React from 'react';
import { IReworkEntry, ITask, IUser, IVideo } from '@/types';

interface ReworkRemarksBoxProps {
  video: IVideo;
  videosMap: Record<string, IVideo>;
  usersMap: Record<string, IUser>;
  task?: ITask | null;
}

export default function ReworkRemarksBox({
  video,
  videosMap,
  usersMap,
  task = null,
}: ReworkRemarksBoxProps) {
  const parent = video.type === 'Child' && video.parentId ? videosMap[video.parentId] : null;
  const entries: IReworkEntry[] = [
    ...(parent?.reworkHistory || []),
    ...(video.reworkHistory || []),
  ];

  if (!entries.length && (task?.reworkRemark || video.lastReworkRemark)) {
    entries.push({
      remark: task?.reworkRemark || video.lastReworkRemark || '',
      by: video.lastReworkBy || '',
      byName: (video.lastReworkBy ? usersMap[video.lastReworkBy]?.name : '') || 'Checker',
      at: video.lastReworkAt || task?.reworkAt || '',
    });
  }

  if (!entries.length) return null;

  return (
    <div className="rounded-[10px] bg-[#fdebea] border border-[#f0b9b6] p-3 my-3 text-[#822622]">
      <b className="text-[13px] block">
        ↩ Rework Remark{entries.length > 1 ? 's' : ''} / Mistake
        {entries.length > 1 ? 's' : ''} Reported
      </b>
      {entries
        .slice()
        .reverse()
        .map((r, idx) => (
          <div key={idx} className="text-xs mt-1.5 leading-relaxed">
            <b>{r.byName || 'Checker'}</b>
            {r.at && (
              <span className="text-[#9b4c48]"> ({new Date(r.at).toLocaleString()})</span>
            )}
            :{' '}
            {r.remark ? (
              <span>{r.remark}</span>
            ) : (
              <span className="text-[#9b4c48] italic">No remark entered</span>
            )}
          </div>
        ))}
    </div>
  );
}
