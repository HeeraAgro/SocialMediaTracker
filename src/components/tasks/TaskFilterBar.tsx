'use client';

import React, { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { IUser } from '@/types';
import { INITIAL_TASK_FILTERS, TaskFilterState } from '@/lib/workflowUtils';

interface TaskFilterBarProps {
  filters: TaskFilterState;
  onChange: (next: TaskFilterState) => void;
  isAdmin: boolean;
  users: IUser[];
  categories: string[];
  languages: string[];
  currentMatchCount: number;
  recentMatchCount: number;
}

const TASK_STAGES = ['Editing', 'Checking', 'Cutting', 'Publishing'] as const;

export default function TaskFilterBar({
  filters,
  onChange,
  isAdmin,
  users,
  categories,
  languages,
  currentMatchCount,
  recentMatchCount,
}: TaskFilterBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const secondaryActiveCount = [
    filters.mode,
    filters.category,
    filters.language,
  ].filter(Boolean).length;

  const hasAnyFilter = Boolean(
    filters.search.trim() ||
      filters.stage ||
      filters.status ||
      filters.mode ||
      filters.category ||
      filters.language ||
      filters.assigneeId ||
      filters.datePreset
  );

  const showMoreRow = moreOpen || secondaryActiveCount > 0 || filters.datePreset === 'custom';

  const update = <K extends keyof TaskFilterState>(key: K, value: TaskFilterState[K]) => {
    const next = { ...filters, [key]: value };
    if (key === 'datePreset' && value !== 'custom') {
      next.dateFrom = '';
      next.dateTo = '';
    }
    onChange(next);
  };

  const employeeOptions = users
    .filter((u) => u.role !== 'Admin')
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="bg-white border border-[#e4eae6] rounded-xl p-4 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)] space-y-3">
      <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2">
        <div className="relative sm:flex-1 sm:min-w-[220px]">
          <Search className="w-4 h-4 text-[#67766e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => update('search', e.target.value)}
            placeholder="Search by Video ID, title, category, language, remark, or person..."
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
            {TASK_STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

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
          </select>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <select
            value={filters.datePreset}
            onChange={(e) =>
              update('datePreset', e.target.value as TaskFilterState['datePreset'])
            }
            aria-label="Filter by date"
            className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-2.5 sm:px-3 py-2 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382]"
          >
            <option value="">All dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="custom">Custom range</option>
          </select>

          {isAdmin && (
            <select
              value={filters.assigneeId}
              onChange={(e) => update('assigneeId', e.target.value)}
              aria-label="Filter by employee"
              className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-2.5 sm:px-3 py-2 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All team members</option>
              {employeeOptions.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors ${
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
        </div>

        {hasAnyFilter && (
          <button
            type="button"
            onClick={() => onChange(INITIAL_TASK_FILTERS)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1 rounded-lg border border-[#e4eae6] bg-[#f8faf9] hover:bg-[#eef2ef] text-[#47574e] px-3 py-2 text-[13px] font-semibold transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {showMoreRow && (
        <div className="pt-2.5 border-t border-[#edf2ef] grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2">
          <select
            value={filters.mode}
            onChange={(e) => update('mode', e.target.value)}
            aria-label="Filter by task type"
            className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#5fa382]"
          >
            <option value="">All assignment types</option>
            <option value="open_accept">Waiting for Accept (Open)</option>
            <option value="accepted">Accepted from Open Pool</option>
            <option value="single">Direct Assigned</option>
            <option value="rework">Rework Tasks Only</option>
          </select>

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

          {filters.datePreset === 'custom' && (
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1.5 min-w-0">
                <label className="text-xs text-[#67766e] font-semibold shrink-0">From</label>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => update('dateFrom', e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-[#dce5df] bg-white px-2 py-1.5 text-[12.5px] sm:text-[13px] outline-none focus:border-[#5fa382]"
                />
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <label className="text-xs text-[#67766e] font-semibold shrink-0">To</label>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => update('dateTo', e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-[#dce5df] bg-white px-2 py-1.5 text-[12.5px] sm:text-[13px] outline-none focus:border-[#5fa382]"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {hasAnyFilter && (
        <div className="text-xs text-[#67766e]">
          Showing <b className="text-[#17231d]">{currentMatchCount}</b> current and{' '}
          <b className="text-[#17231d]">{recentMatchCount}</b> recent/previous matching tasks
        </div>
      )}
    </div>
  );
}
