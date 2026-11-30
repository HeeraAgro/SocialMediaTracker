import React from 'react';

interface StatsCardProps {
  label: string;
  value: number | string;
  foot?: string;
  icon?: string;
}

export default function StatsCard({ label, value, foot = '', icon = '●' }: StatsCardProps) {
  return (
    <div className="bg-white border border-[#e4eae6] rounded-xl px-3.5 py-3.5 sm:px-4 sm:py-4 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)] min-w-0 flex flex-col justify-between">
      <div className="text-[11.5px] sm:text-xs font-semibold text-[#67766e] flex items-center gap-1.5 min-w-0">
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="text-[22px] sm:text-[26px] font-bold text-[#17231d] mt-1.5 leading-tight">
        {value}
      </div>
      {foot && <div className="text-[11px] sm:text-xs text-[#67766e] mt-1 leading-snug">{foot}</div>}
    </div>
  );
}
