'use client';

import React, { useMemo, useState } from 'react';
import { CalendarClock, Eye, Search, UserCheck, Video as VideoIcon, X } from 'lucide-react';
import StatusPill from '@/components/ui/StatusPill';
import EmptyState from '@/components/ui/EmptyState';
import { STAGES } from '@/lib/constants';
import { formatDateOnly, formatDateTime, toLocalYmd } from '@/lib/workflowUtils';
import { Stage, StageAuditInfo, VideoAuditRecord } from '@/types';

interface VideoAuditPanelProps {
  audits: VideoAuditRecord[];
  onViewDetails: (videoId: string) => void;
  periodFrom?: string;
  periodTo?: string;
  title?: string;
  subtitle?: string;
  defaultPageSize?: number;
}

const PAGE_SIZE = 10;

function StageInfoBlock({
  label,
  info,
  extra,
}: {
  label: string;
  info: StageAuditInfo;
  extra?: React.ReactNode;
}) {
  const isDone = info.status === 'Completed' || info.status === 'Published';
  const isRework = info.status === 'Rework';
  const isActive =
    info.status === 'In Progress' || info.status === 'Pending' || info.status === 'Open';

  const badgeCls = isDone
    ? 'bg-[#e8f5ee] text-[#16734c]'
    : isRework
      ? 'bg-[#fdebea] text-[#a23d38]'
      : isActive
        ? 'bg-[#eaf2ff] text-[#265796]'
        : 'bg-[#eef2ef] text-[#67766e]';

  return (
    <div className="rounded-lg border border-[#e4eae6] bg-[#fafcfb] p-3 min-w-0">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#67766e]">
          {label}
        </span>
        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold shrink-0 ${badgeCls}`}>
          {info.status}
        </span>
      </div>
      <div className="text-[13px] font-bold text-[#17231d] break-words">{info.name}</div>
      <div className="text-[11.5px] text-[#67766e] mt-0.5 flex items-start gap-1">
        <CalendarClock className="w-3 h-3 shrink-0 mt-0.5" />
        <span className="break-words">
          {info.completedAt
            ? formatDateTime(info.completedAt)
            : info.acceptedAt
              ? `Accepted: ${formatDateTime(info.acceptedAt)}`
              : info.at
                ? formatDateTime(info.at)
                : 'Not started'}
        </span>
      </div>
      {info.remark && (
        <div className="text-[11px] text-[#a23d38] mt-1 break-words">↩ {info.remark}</div>
      )}
      {extra}
    </div>
  );
}

export default function VideoAuditPanel({
  audits,
  onViewDetails,
  periodFrom = '',
  periodTo = '',
  title = 'Search by Video ID & All Videos Status',
  subtitle = 'Search any Video ID to check current status, who shooted, who edited, and exact date & time.',
  defaultPageSize = PAGE_SIZE,
}: VideoAuditPanelProps) {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'' | Stage>('');
  const [typeFilter, setTypeFilter] = useState<'' | 'Main' | 'Child'>('');
  const [filterByPeriod, setFilterByPeriod] = useState(false);
  const [page, setPage] = useState(1);

  const hasPeriod = Boolean(periodFrom || periodTo);
  const q = search.trim().toLowerCase();

  const filteredAudits = useMemo(() => {
    return audits.filter((a) => {
      if (stageFilter && a.currentStage !== stageFilter) return false;
      if (typeFilter && a.type !== typeFilter) return false;

      if (filterByPeriod && hasPeriod && !q) {
        const ymd =
          a.shooted.shootDate && /^\d{4}-\d{2}-\d{2}$/.test(a.shooted.shootDate)
            ? a.shooted.shootDate
            : toLocalYmd(new Date(a.createdAt));
        if (periodFrom && ymd < periodFrom) return false;
        if (periodTo && ymd > periodTo) return false;
      }

      if (q) {
        const haystack = [
          a.videoId,
          a.parentId,
          a.title,
          a.shooted.name,
          a.shooted.employeeId,
          a.edited.name,
          a.checked.name,
          a.cut.name,
          a.published.name,
          a.currentStage,
          a.currentStatus,
          a.category,
          a.language,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [audits, stageFilter, typeFilter, filterByPeriod, hasPeriod, periodFrom, periodTo, q]);

  const featuredMatches = useMemo(() => {
    if (!q) return [];
    const exact = filteredAudits.filter((a) => a.videoId.toLowerCase() === q);
    if (exact.length > 0) return exact;
    return filteredAudits.slice(0, 3);
  }, [filteredAudits, q]);

  const totalPages = Math.max(1, Math.ceil(filteredAudits.length / defaultPageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * defaultPageSize;
  const pageItems = filteredAudits.slice(startIdx, startIdx + defaultPageSize);

  return (
    <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[16px] font-bold text-[#17231d]">{title}</h3>
          <p className="text-xs text-[#67766e] mt-0.5">{subtitle}</p>
        </div>
        <span className="inline-flex items-center rounded-full bg-[#eef2ef] text-[#4f6057] px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
          {filteredAudits.length} video{filteredAudits.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Search & Filter Row */}
      <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2">
        <div className="relative sm:flex-1 sm:min-w-[230px]">
          <Search className="w-4 h-4 text-[#67766e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Video ID (e.g. 201NS), title, shooter, or editor..."
            className="w-full rounded-lg border border-[#d9e3dd] bg-white pl-9 pr-8 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#67766e] hover:text-[#17231d]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as '' | 'Main' | 'Child');
              setPage(1);
            }}
            aria-label="Filter by video type"
            className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-2.5 sm:px-3 py-2 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382]"
          >
            <option value="">All types</option>
            <option value="Main">Main Videos</option>
            <option value="Child">Cut Parts</option>
          </select>

          <select
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value as '' | Stage);
              setPage(1);
            }}
            aria-label="Filter by current stage"
            className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-2.5 sm:px-3 py-2 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382]"
          >
            <option value="">All stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {hasPeriod && !q && (
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce5df] bg-[#f8faf9] px-3 py-2 text-xs font-semibold text-[#314138] cursor-pointer">
            <input
              type="checkbox"
              checked={filterByPeriod}
              onChange={(e) => {
                setFilterByPeriod(e.target.checked);
                setPage(1);
              }}
              className="w-3.5 h-3.5 accent-[#16734c]"
            />
            <span>Match selected shoot period</span>
          </label>
        )}

        {(search || stageFilter || typeFilter || filterByPeriod) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStageFilter('');
              setTypeFilter('');
              setFilterByPeriod(false);
              setPage(1);
            }}
            className="w-full sm:w-auto rounded-lg border border-[#e4eae6] bg-[#f8faf9] hover:bg-[#eef2ef] text-[#47574e] px-3 py-2 text-xs font-semibold transition-colors"
          >
            Reset
          </button>
        )}
      </div>

      {/* Detailed Lookup Cards when searching by Video ID / keyword */}
      {featuredMatches.length > 0 && (
        <div className="space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#16734c]">
            Video Lookup Result{featuredMatches.length > 1 ? `s (${featuredMatches.length})` : ''}
          </div>
          {featuredMatches.map((a) => (
            <div
              key={a.videoId}
              className="rounded-xl border border-[#b7dec7] bg-[#f5fbf7] p-3.5 sm:p-4 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[#dcece3]">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <VideoIcon className="w-4 h-4 text-[#16734c] shrink-0" />
                  <span className="text-[16px] font-bold text-[#17231d]">{a.videoId}</span>
                  <span className="text-[14px] font-semibold text-[#314138] break-words">
                    {a.title}
                  </span>
                  <span className="inline-flex rounded-md bg-white border border-[#dce5df] px-2 py-0.5 text-[11px] font-semibold text-[#4f6057]">
                    {a.type === 'Child' && a.parentId ? `Part of ${a.parentId}` : a.type}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#e8f5ee] border border-[#a9dfc2] text-[#145638] px-2.5 py-0.5 text-xs font-semibold">
                    Currently at: {a.currentStage}
                  </span>
                  <StatusPill status={a.currentStatus} />
                  {a.currentHolder && a.currentHolder !== '—' && (
                    <span className="text-xs text-[#4f6057] font-medium">· {a.currentHolder}</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onViewDetails(a.videoId)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16734c] hover:bg-[#105d3c] text-white font-semibold text-xs px-3 py-2 sm:py-1.5 transition-colors shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Full Details
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
                <div className="rounded-lg border border-[#e4eae6] bg-white p-3 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#67766e]">
                      Shooted By
                    </span>
                    <span className="rounded-full bg-[#e8f5ee] text-[#16734c] px-2 py-0.5 text-[10.5px] font-semibold">
                      Done
                    </span>
                  </div>
                  <div className="text-[13px] font-bold text-[#17231d] flex flex-wrap items-center gap-1.5">
                    <span>{a.shooted.name}</span>
                    {a.shooted.employeeId && (
                      <span className="rounded bg-[#eef2ef] px-1.5 py-0.2 text-[10px] font-semibold text-[#47574e]">
                        {a.shooted.employeeId}
                      </span>
                    )}
                  </div>
                  {a.shooted.shootDate && (
                    <div className="text-[11.5px] text-[#314138] mt-0.5">
                      Shoot Date: <b>{formatDateOnly(a.shooted.shootDate)}</b>
                    </div>
                  )}
                  <div className="text-[11px] text-[#67766e] mt-0.5 flex items-start gap-1">
                    <CalendarClock className="w-3 h-3 shrink-0 mt-0.5" />
                    <span>{formatDateTime(a.shooted.at)}</span>
                  </div>
                </div>

                <StageInfoBlock
                  label="Edited By"
                  info={a.edited}
                  extra={
                    a.editingPasses.length > 1 ? (
                      <div className="mt-1.5 pt-1.5 border-t border-[#e8eeea] space-y-0.5">
                        <div className="text-[10px] font-semibold uppercase text-[#67766e]">
                          {a.editingPasses.length} Editing Passes:
                        </div>
                        {a.editingPasses.map((p, i) => (
                          <div key={i} className="text-[11px] text-[#4f6057] break-words">
                            #{i + 1} {p.name} ({p.status}) · {formatDateTime(p.completedAt || p.at)}
                          </div>
                        ))}
                      </div>
                    ) : null
                  }
                />

                <StageInfoBlock label="Checked By" info={a.checked} />

                <StageInfoBlock
                  label="Cut By"
                  info={a.cut}
                  extra={
                    a.parts.length > 0 ? (
                      <div className="text-[11px] text-[#265796] font-medium mt-1 break-words">
                        Parts: {a.parts.join(', ')}
                      </div>
                    ) : null
                  }
                />

                <StageInfoBlock
                  label="Published By"
                  info={a.published}
                  extra={
                    a.published.channelName || a.published.publishDate ? (
                      <div className="text-[11px] text-[#4f6057] mt-1 break-words">
                        {[
                          a.published.channelName,
                          a.published.publishDate ? `Pub: ${a.published.publishDate}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    ) : null
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* All Videos Status List / Table */}
      {filteredAudits.length === 0 ? (
        <EmptyState
          title="No matching videos found"
          description="Try clearing your Video ID search or stage filters."
        />
      ) : (
        <div>
          {/* Mobile Cards (< md) */}
          <div className="md:hidden space-y-2.5">
            {pageItems.map((a) => (
              <div
                key={a.videoId}
                className="rounded-xl border border-[#e4eae6] bg-[#fafcfb] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onViewDetails(a.videoId)}
                        className="text-sm font-bold text-[#16734c] hover:underline"
                      >
                        {a.videoId}
                      </button>
                      <span className="rounded bg-white border border-[#dce5df] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#4f6057]">
                        {a.type === 'Child' && a.parentId
                          ? `Child of ${a.parentId}`
                          : a.parts.length > 0
                            ? `Main · ${a.parts.length} parts`
                            : 'Main'}
                      </span>
                    </div>
                    <div className="text-[14px] font-semibold text-[#17231d] mt-1 break-words">
                      {a.title}
                    </div>
                  </div>
                  <StatusPill status={a.currentStatus} />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-[#eef7f2] border border-[#b7dec7] text-[#145638] px-2 py-0.5 font-semibold">
                    Currently at: {a.currentStage}
                  </span>
                  {a.currentHolder && a.currentHolder !== '—' && (
                    <span className="text-[#4f6057] inline-flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-[#16734c]" />
                      {a.currentHolder}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-white rounded-lg border border-[#e4eae6] p-2.5">
                  <div className="min-w-0">
                    <span className="block text-[10.5px] font-semibold uppercase text-[#67766e]">
                      Shooted By
                    </span>
                    <b className="text-[#17231d] break-words">
                      {a.shooted.name}
                      {a.shooted.employeeId ? ` (${a.shooted.employeeId})` : ''}
                    </b>
                    <div className="text-[11px] text-[#67766e] mt-0.5">
                      {formatDateTime(a.shooted.at)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10.5px] font-semibold uppercase text-[#67766e]">
                      Edited By
                    </span>
                    <b className="text-[#17231d] break-words">{a.edited.name}</b>
                    <div className="text-[11px] text-[#67766e] mt-0.5">
                      {a.edited.completedAt
                        ? formatDateTime(a.edited.completedAt)
                        : a.edited.acceptedAt
                          ? `Accepted: ${formatDateTime(a.edited.acceptedAt)}`
                          : a.edited.status !== 'Not Started'
                            ? `${a.edited.status}`
                            : 'Not started'}
                    </div>
                  </div>
                </div>

                <div className="text-[11.5px] text-[#4f6057] grid grid-cols-1 gap-0.5">
                  <div>
                    <span className="text-[#67766e]">Check:</span> <b>{a.checked.name}</b>
                    {a.checked.completedAt && ` (${formatDateTime(a.checked.completedAt)})`}
                  </div>
                  <div>
                    <span className="text-[#67766e]">Cut:</span> <b>{a.cut.name}</b>
                    {a.cut.completedAt && ` (${formatDateTime(a.cut.completedAt)})`}
                  </div>
                  <div>
                    <span className="text-[#67766e]">Publish:</span> <b>{a.published.name}</b>
                    {a.published.completedAt && ` (${formatDateTime(a.published.completedAt)})`}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onViewDetails(a.videoId)}
                  className="w-full rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-2 transition-colors"
                >
                  Details
                </button>
              </div>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                    Video ID
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                    Video Title
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                    Current Status
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                    Shooted By &amp; Date/Time
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                    Edited By &amp; Date/Time
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                    Checking / Cutting / Publish
                  </th>
                  <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((a) => (
                  <tr
                    key={a.videoId}
                    className="hover:bg-[#fafcfb] border-b border-[#e4eae6] last:border-b-0"
                  >
                    <td className="py-3 px-3 whitespace-nowrap align-top text-[13px]">
                      <button
                        type="button"
                        onClick={() => onViewDetails(a.videoId)}
                        className="font-bold text-[#16734c] hover:underline"
                      >
                        {a.videoId}
                      </button>
                      <div className="text-[11px] text-[#67766e] mt-0.5">
                        {a.type === 'Child' && a.parentId
                          ? `Child of ${a.parentId}`
                          : a.parts.length > 0
                            ? `Main · ${a.parts.length} parts`
                            : 'Main'}
                      </div>
                    </td>

                    <td className="py-3 px-3 min-w-[165px] align-top text-[13px]">
                      <div className="font-semibold text-[#17231d]">{a.title}</div>
                      {(a.category || a.language) && (
                        <div className="text-xs text-[#67766e] mt-0.5">
                          {[a.category, a.language].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top text-[12.5px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-[#17231d]">{a.currentStage}</span>
                        <StatusPill status={a.currentStatus} />
                      </div>
                      {a.currentHolder && a.currentHolder !== '—' && (
                        <div className="text-[11.5px] text-[#4f6057] mt-1 flex items-center gap-1">
                          <UserCheck className="w-3 h-3 text-[#16734c] shrink-0" />
                          <span>{a.currentHolder}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap align-top text-xs">
                      <div className="font-semibold text-[#17231d]">
                        {a.shooted.name}
                        {a.shooted.employeeId ? ` (${a.shooted.employeeId})` : ''}
                      </div>
                      {a.shooted.shootDate && (
                        <div className="text-[11px] text-[#47574e]">
                          Shoot: {formatDateOnly(a.shooted.shootDate)}
                        </div>
                      )}
                      <div className="text-[11px] text-[#67766e]">
                        {formatDateTime(a.shooted.at)}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap align-top text-xs">
                      <div className="font-semibold text-[#17231d]">{a.edited.name}</div>
                      <div className="text-[11px] text-[#67766e]">
                        {a.edited.completedAt
                          ? formatDateTime(a.edited.completedAt)
                          : a.edited.acceptedAt
                            ? `Accepted: ${formatDateTime(a.edited.acceptedAt)}`
                            : a.edited.status !== 'Not Started'
                              ? `${a.edited.status} · ${formatDateTime(a.edited.at)}`
                              : 'Not started'}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top text-[11.5px] text-[#4f6057] space-y-0.5 min-w-[200px]">
                      <div>
                        <span className="text-[#67766e]">Check:</span>{' '}
                        <b className="text-[#17231d]">{a.checked.name}</b>
                        {a.checked.completedAt && (
                          <span className="text-[#67766e]">
                            {' '}
                            ({formatDateTime(a.checked.completedAt)})
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-[#67766e]">Cut:</span>{' '}
                        <b className="text-[#17231d]">{a.cut.name}</b>
                        {a.cut.completedAt && (
                          <span className="text-[#67766e]">
                            {' '}
                            ({formatDateTime(a.cut.completedAt)})
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-[#67766e]">Publish:</span>{' '}
                        <b className="text-[#17231d]">{a.published.name}</b>
                        {a.published.completedAt && (
                          <span className="text-[#67766e]">
                            {' '}
                            ({formatDateTime(a.published.completedAt)})
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => onViewDetails(a.videoId)}
                        className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 mt-3 border-t border-[#e4eae6] text-xs text-[#67766e]">
              <span>
                Showing <b>{startIdx + 1}</b>–
                <b>{Math.min(startIdx + defaultPageSize, filteredAudits.length)}</b> of{' '}
                <b>{filteredAudits.length}</b> videos
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-[7px] border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] disabled:opacity-50 px-2.5 py-1 font-semibold text-[#17231d]"
                >
                  Previous
                </button>
                <span className="px-1.5 font-medium text-[#17231d]">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-[7px] border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] disabled:opacity-50 px-2.5 py-1 font-semibold text-[#17231d]"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
