'use client';

import React from 'react';
import { buildPipelineSteps } from '@/lib/workflowUtils';
import { ILog, IUser, IVideo } from '@/types';

interface PipelineTrackerProps {
  video: IVideo;
  videosMap: Record<string, IVideo>;
  usersMap: Record<string, IUser>;
  logs?: ILog[];
}

const STATE_STYLES = {
  done: {
    icon: '✓',
    dot: 'border-[#16734c] bg-[#e8f5ee] text-[#16734c]',
    label: 'text-[#16734c]',
    card: 'border-[#c5e6d2] bg-[#f4fbf7]',
  },
  active: {
    icon: '●',
    dot: 'border-[#e4950a] bg-[#fff4dc] text-[#92610a]',
    label: 'text-[#92610a]',
    card: 'border-[#f0cf84] bg-[#fffcf3]',
  },
  open: {
    icon: '⏳',
    dot: 'border-[#28599a] border-dashed bg-[#eaf2ff] text-[#28599a]',
    label: 'text-[#28599a]',
    card: 'border-[#bdd4fb] bg-[#f4f8ff]',
  },
  rework: {
    icon: '↩',
    dot: 'border-[#a23d38] bg-[#fdebea] text-[#a23d38]',
    label: 'text-[#a23d38]',
    card: 'border-[#f0b9b6] bg-[#fff6f6]',
  },
  pending: {
    icon: '○',
    dot: 'border-[#d5ded9] bg-white text-[#67766e]',
    label: 'text-[#67766e]',
    card: 'border-[#e4eae6] bg-[#fafcfb]',
  },
} as const;

export default function PipelineTracker({
  video,
  videosMap,
  usersMap,
  logs = [],
}: PipelineTrackerProps) {
  const steps = buildPipelineSteps(video, videosMap, usersMap, logs);

  return (
    <div>
      {/* Mobile compact 2-column grid (no horizontal scroll needed) */}
      <div className="grid grid-cols-2 gap-1.5 sm:hidden py-1">
        {steps.map((step) => {
          const st = STATE_STYLES[step.state];
          return (
            <div
              key={step.stage}
              className={`rounded-lg border px-2.5 py-2 flex items-start gap-2 min-w-0 ${st.card}`}
            >
              <span
                className={`w-5 h-5 rounded-full border grid place-items-center text-[10px] font-bold shrink-0 mt-0.5 ${st.dot}`}
              >
                {st.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className={`text-[11px] font-bold leading-tight truncate ${st.label}`}>
                  {step.label}
                </div>
                <div className="text-[11px] text-[#415048] leading-tight mt-0.5 break-words">
                  {step.person || '—'}
                </div>
                {step.isAccepted && (
                  <div className="text-[10px] text-[#16734c] font-semibold mt-0.5">
                    ✓ Accepted
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tablet & Desktop 6-step horizontal connected pipeline */}
      <div className="hidden sm:grid grid-cols-6 gap-1 py-1">
        {steps.map((step) => {
          const st = STATE_STYLES[step.state];
          return (
            <div
              key={step.stage}
              className={`pipeline-connector relative flex flex-col items-center px-1 min-w-0 ${
                step.state === 'done' ? 'done' : ''
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full border-2 grid place-items-center text-[11px] font-bold relative z-10 ${st.dot}`}
              >
                {st.icon}
              </div>
              <div className={`text-[11px] mt-1 text-center leading-tight font-semibold ${st.label}`}>
                {step.label}
              </div>
              {step.person ? (
                <div className="text-[11px] text-[#415048] mt-0.5 text-center leading-tight break-words w-full">
                  {step.person}
                  {step.isAccepted && (
                    <div className="text-[10px] text-[#16734c] font-semibold">✓ Accepted</div>
                  )}
                </div>
              ) : (
                <div className="text-[11px] text-[#67766e] mt-0.5 text-center">—</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
