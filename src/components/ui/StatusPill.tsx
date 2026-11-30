'use client';

import React from 'react';
import { roleLabelPlural } from '@/lib/constants';
import { Role } from '@/types';

interface StatusPillProps {
  status: string;
  openRole?: Role | string | null;
  isRework?: boolean;
}

export default function StatusPill({ status, openRole = null, isRework = false }: StatusPillProps) {
  if (status === 'Open') {
    const label = `${isRework ? 'Open (Rework)' : 'Open'}${openRole ? ' · All ' + roleLabelPlural(openRole) : ''}`;
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#fff4dc] text-[#8f5e08] border border-[#f0cf84] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">
        {label}
      </span>
    );
  }

  let colorCls = 'bg-[#eef2ef] text-[#4f6057]';
  if (status === 'Published' || status === 'Completed') {
    colorCls = 'bg-[#e8f5ee] text-[#16734c]';
  } else if (status === 'Rework') {
    colorCls = 'bg-[#fdebea] text-[#a23d38]';
  } else if (status === 'In Progress') {
    colorCls = 'bg-[#eaf2ff] text-[#265796]';
  } else if (status === 'Pending') {
    colorCls = 'bg-[#fff4dc] text-[#8f5e08]';
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${colorCls}`}
    >
      {status}
    </span>
  );
}
