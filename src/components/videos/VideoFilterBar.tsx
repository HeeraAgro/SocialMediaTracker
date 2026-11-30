'use client';

import React, { useState } from 'react';
import { Calendar, Search, SlidersHorizontal, X } from 'lucide-react';
import { STAGES } from '@/lib/constants';
import {
  formatDateOnly,
  getPresetDateRange,
  INITIAL_VIDEO_FILTERS,
  resolveVideoFilterBounds,
  VideoFilterState,
} from '@/lib/workflowUtils';
import { IUser } from '@/types';

interface VideoFilterBarProps {
  filters: VideoFilterState;
  onChange: (next: VideoFilterState) => void;
  users?: IUser[];
  categories?: string[];
  languages?: string[];
  showTypeFilter?: boolean;
  showStatusFilter?: boolean;
  showMoreToggle?: boolean;
  defaultFilters?: VideoFilterState;
  resetLabel?: string;
  matchCount?: number;
}

const DATE_PRESETS: Array<{ id: VideoFilterState['datePreset']; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: 'month', label: 'This Month' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '', label: 'All Dates' },
];

export default function VideoFilterBar({
  filters,
  onChange,
  users = [],
  categories = [],
  languages = [],
  showTypeFilter = false,
  showStatusFilter = true,
  showMoreToggle = true,
  defaultFilters = INITIAL_VIDEO_FILTERS,
  resetLabel = 'Reset',
  matchCount,
}: VideoFilterBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const { from, to } = resolveVideoFilterBounds(filters);
  const secondaryActiveCount = [
    filters.type,
    filters.category,
    filters.language,
    filters.creatorId,
  ].filter(Boolean).length;

  const isDirty =
    filters.search !== defaultFilters.search ||
    filters.stage !== defaultFilters.stage ||
    filters.status !== defaultFilters.status ||
    filters.type !== defaultFilters.type ||
    filters.category !== defaultFilters.category ||
    filters.language !== defaultFilters.language ||
    filters.creatorId !== defaultFilters.creatorId ||
    filters.datePreset !== defaultFilters.datePreset ||
    filters.dateFrom !== defaultFilters.dateFrom ||
    filters.dateTo !== defaultFilters.dateTo;

  const update = <K extends keyof VideoFilterState>(key: K, value: VideoFilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const applyDatePreset = (preset: VideoFilterState['datePreset']) => {
    const range = getPresetDateRange(preset === 'custom' ? '' : preset);
    onChange({
      ...filters,
      datePreset: preset,
      dateFrom: range.from,
      dateTo: range.to,
    });
  };

  const handleDateInput = (which: 'dateFrom' | 'dateTo', val: string) => {
    const next = {
      ...filters,
      datePreset: (val || (which === 'dateFrom' ? filters.dateTo : filters.dateFrom)
        ? 'custom'
        : '') as VideoFilterState['datePreset'],
      [which]: val,
    };
    if (which === 'dateFrom' && filters.datePreset !== 'custom') {
      next.dateTo = resolveVideoFilterBounds(filters).to;
    }
    if (which === 'dateTo' && filters.datePreset !== 'custom') {
      next.dateFrom = resolveVideoFilterBounds(filters).from;
    }
    onChange(next);
  };

  const shootersAndCreators = users
    .filter((u) => u.role === 'Shooting' || u.role === 'Video Cutting')
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const showMoreRow = showMoreToggle && (moreOpen || secondaryActiveCount > 0);
  const periodLabel =
    from || to
      ? from && to && from === to
        ? formatDateOnly(from)
        : `${from ? formatDateOnly(from) : 'Start'} → ${to ? formatDateOnly(to) : 'Today'}`
      : 'All Dates';

  return (
    <div className="space-y-3">
      {/* Row 1: Search by Video ID, Stage, Status, More Filters */}
      <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2">
        <div className="relative sm:flex-1 sm:min-w-[220px]">
          <Search className="w-4 h-4 text-[#67766e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => update('search', e.target.value)}
            placeholder="Search Video ID, title, category, or person..."
            className="w-full rounded-lg border border-[#d9e3dd] bg-white pl-9 pr-8 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => update('search', '')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#67766e] hover:text-[#17231d]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <select
            value={filters.stage}
            onChange={(e) => update('stage', e.target.value)}
            aria-label="Filter by stage"
            className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-2.5 sm:px-3 py-2 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382]"
          >
            <option value="">All stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {showStatusFilter && (
            <select
              value={filters.status}
              onChange={(e) => update('status', e.target.value)}
              aria-label="Filter by status"
              className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-2.5 sm:px-3 py-2 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All statuses</option>
              <option value="Open">Open (To Accept)</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Rework">Rework</option>
              <option value="Completed">Completed</option>
              <option value="Published">Published</option>
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showMoreToggle && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors ${
                showMoreRow
                  ? 'border-[#9ccdb3] bg-[#eef7f2] text-[#145638]'
                  : 'border-[#dce5df] bg-white text-[#17231d] hover:bg-[#f7faf8]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>More Filters</span>
              {secondaryActiveCount > 0 && (
                <span className="rounded-full bg-[#16734c] text-white px-1.5 py-0.2 text-[10px] font-bold">
                  {secondaryActiveCount}
                </span>
              )}
            </button>
          )}

          {isDirty && (
            <button
              type="button"
              onClick={() => onChange(defaultFilters)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 rounded-lg border border-[#e4eae6] bg-[#f8faf9] hover:bg-[#eef2ef] text-[#47574e] px-3 py-2 text-[13px] font-semibold transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>{resetLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Date Presets & From/To Date Pickers */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2.5 border-t border-[#edf2ef]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#67766e] mr-0.5">
            <Calendar className="w-3.5 h-3.5 text-[#16734c]" />
            Date:
          </span>
          {DATE_PRESETS.map((p) => {
            const active = filters.datePreset === p.id;
            return (
              <button
                key={p.id || 'all'}
                type="button"
                onClick={() => applyDatePreset(p.id)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#16734c] text-white border-[#16734c]'
                    : 'bg-[#f8faf9] text-[#47574e] border-[#dce5df] hover:bg-[#eef7f2] hover:border-[#9ccdb3]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 min-w-0">
            <label className="text-xs font-semibold text-[#67766e] shrink-0">From</label>
            <input
              type="date"
              value={from}
              onChange={(e) => handleDateInput('dateFrom', e.target.value)}
              aria-label="Filter from date"
              className="w-full min-w-0 rounded-lg border border-[#dce5df] bg-white px-2 py-1.5 text-[12.5px] sm:text-[13px] outline-none focus:border-[#5fa382]"
            />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <label className="text-xs font-semibold text-[#67766e] shrink-0">To</label>
            <input
              type="date"
              value={to}
              onChange={(e) => handleDateInput('dateTo', e.target.value)}
              aria-label="Filter to date"
              className="w-full min-w-0 rounded-lg border border-[#dce5df] bg-white px-2 py-1.5 text-[12.5px] sm:text-[13px] outline-none focus:border-[#5fa382]"
            />
          </div>
        </div>
      </div>

      {/* Row 3: Optional More Filters (Type, Category, Language, Creator) */}
      {showMoreRow && (
        <div className="pt-2.5 border-t border-[#edf2ef] flex flex-wrap items-center gap-2.5">
          {showTypeFilter && (
            <select
              value={filters.type}
              onChange={(e) => update('type', e.target.value as '' | 'Main' | 'Child')}
              aria-label="Filter by video type"
              className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All types (Main &amp; Parts)</option>
              <option value="Main">Main Videos Only</option>
              <option value="Child">Cut Parts Only</option>
            </select>
          )}

          {categories.length > 0 && (
            <select
              value={filters.category}
              onChange={(e) => update('category', e.target.value)}
              aria-label="Filter by category"
              className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}

          {languages.length > 0 && (
            <select
              value={filters.language}
              onChange={(e) => update('language', e.target.value)}
              aria-label="Filter by language"
              className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All languages</option>
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          )}

          {shootersAndCreators.length > 0 && (
            <select
              value={filters.creatorId}
              onChange={(e) => update('creatorId', e.target.value)}
              aria-label="Filter by creator"
              className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All creators / shooters</option>
              {shootersAndCreators.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Active filter summary line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#67766e]">
        <span>
          Date filter: <b className="text-[#17231d]">{periodLabel}</b>
        </span>
        {typeof matchCount === 'number' && (
          <span>
            Showing <b className="text-[#17231d]">{matchCount}</b> matching video
            {matchCount === 1 ? '' : 's'}
          </span>
        )}
      </div>
    </div>
  );
}
