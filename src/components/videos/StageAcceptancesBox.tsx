'use client';

import React from 'react';
import { roleLabelPlural } from '@/lib/constants';
import { getStageAcceptances, getStageAssignments, getVideoOpenRole } from '@/lib/workflowUtils';
import { IVideo } from '@/types';

interface StageAcceptancesBoxProps {
  video: IVideo;
  videosMap: Record<string, IVideo>;
}

export default function StageAcceptancesBox({ video, videosMap }: StageAcceptancesBoxProps) {
  const accs = getStageAcceptances(video, videosMap);
  const asgs = getStageAssignments(video, videosMap);
  const stages = ['Editing', 'Checking', 'Cutting', 'Publishing'] as const;

  const items = stages
    .map((s) => {
      const acc = accs[s];
      const asg = asgs[s];
      if (video.stage === s && video.status === 'Open') {
        return (
          <span
            key={s}
            className="inline-flex items-center gap-1 rounded-full bg-[#fff4dc] text-[#8f5e08] border border-[#f0cf84] px-2.5 py-0.5 text-[11px] font-semibold"
          >
            ⏳ {s}: Open to All {roleLabelPlural(getVideoOpenRole(video))}
          </span>
        );
      }
      if (acc) {
        return (
          <span
            key={s}
            className="inline-flex items-center gap-1 rounded-full bg-[#e6f6ee] text-[#115e3b] border border-[#a9dfc2] px-2.5 py-0.5 text-[11px] font-semibold"
          >
            ✓ Accepted for {s} by {acc.userName}
          </span>
        );
      }
      if (asg?.mode === 'single' && asg.userName) {
        return (
          <span
            key={s}
            className="inline-flex items-center gap-1 rounded-full bg-[#eaf2ff] text-[#265796] px-2.5 py-0.5 text-[11px] font-semibold"
          >
            👤 {s}: Assigned to {asg.userName}
          </span>
        );
      }
      return null;
    })
    .filter(Boolean);

  if (!items.length) return null;

  return (
    <div className="my-3">
      <div className="text-[11px] text-[#67766e] font-semibold uppercase tracking-wide mb-1.5">
        Stage Acceptance & Ownership
      </div>
      <div className="flex flex-wrap gap-1.5">{items}</div>
    </div>
  );
}
