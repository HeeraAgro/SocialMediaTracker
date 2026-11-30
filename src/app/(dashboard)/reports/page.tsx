'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, Eye, Film, X } from 'lucide-react';
import StatsCard from '@/components/dashboard/StatsCard';
import EmptyState from '@/components/ui/EmptyState';
import Modal from '@/components/ui/Modal';
import PaginationBar from '@/components/ui/PaginationBar';
import StatusPill from '@/components/ui/StatusPill';
import VideoAuditPanel from '@/components/admin/VideoAuditPanel';
import VideoDetailsModal from '@/components/videos/VideoDetailsModal';
import { useReports } from '@/hooks/useAdminData';
import { useAuth } from '@/context/AuthContext';
import { EMPLOYEE_ROLES } from '@/lib/constants';
import {
  formatDateOnly,
  formatDateTime,
  getPresetDateRange,
  ReportDatePreset,
} from '@/lib/workflowUtils';
import { EmployeePeriodStats, Role } from '@/types';

const PRESETS: Array<{ id: ReportDatePreset; label: string }> = [
  { id: '', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: 'month', label: 'This Month' },
  { id: '30d', label: 'Last 30 Days' },
];

const EMP_PAGE_SIZE = 15;

export default function ReportsPage() {
  const { user } = useAuth();

  const [preset, setPreset] = useState<ReportDatePreset>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | Role>('');
  const [empSearch, setEmpSearch] = useState('');
  const [empPage, setEmpPage] = useState(1);
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);
  const [detailsVideoId, setDetailsVideoId] = useState<string | null>(null);

  const { data, isLoading, error, mutate } = useReports(dateFrom, dateTo);

  const applyPreset = (nextPreset: ReportDatePreset) => {
    setPreset(nextPreset);
    const { from, to } = getPresetDateRange(nextPreset);
    setDateFrom(from);
    setDateTo(to);
  };

  const handleDateChange = (which: 'from' | 'to', value: string) => {
    setPreset('');
    if (which === 'from') setDateFrom(value);
    else setDateTo(value);
  };

  const resetFilters = () => {
    setPreset('');
    setDateFrom('');
    setDateTo('');
    setRoleFilter('');
    setEmpSearch('');
  };

  const filteredEmployees = useMemo(() => {
    const list = data?.employeeStats || [];
    const q = empSearch.trim().toLowerCase();
    return list.filter((emp) => {
      if (roleFilter && emp.role !== roleFilter) return false;
      if (q) {
        const hit =
          emp.name.toLowerCase().includes(q) ||
          emp.email.toLowerCase().includes(q) ||
          emp.role.toLowerCase().includes(q) ||
          (emp.employeeId || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [data?.employeeStats, roleFilter, empSearch]);

  const empTotalPages = Math.max(1, Math.ceil(filteredEmployees.length / EMP_PAGE_SIZE));
  const safeEmpPage = Math.min(empPage, empTotalPages);
  const paginatedEmployees = useMemo(() => {
    const startIdx = (safeEmpPage - 1) * EMP_PAGE_SIZE;
    return filteredEmployees.slice(startIdx, startIdx + EMP_PAGE_SIZE);
  }, [filteredEmployees, safeEmpPage]);

  const totals = useMemo(() => {
    return filteredEmployees.reduce(
      (acc, emp) => {
        acc.shooted += emp.shooted;
        acc.edited += emp.edited;
        acc.checked += emp.checked;
        acc.cut += emp.cut;
        acc.published += emp.published;
        acc.activeNow += emp.activeNow;
        acc.totalDone += emp.role === 'Shooting' ? emp.shooted : emp.completed;
        return acc;
      },
      { shooted: 0, edited: 0, checked: 0, cut: 0, published: 0, activeNow: 0, totalDone: 0 }
    );
  }, [filteredEmployees]);

  const selectedEmployee: EmployeePeriodStats | null = useMemo(() => {
    if (!selectedEmpId || !data) return null;
    return data.employeeStats.find((e) => e._id === selectedEmpId) || null;
  }, [selectedEmpId, data]);

  if (user?.role !== 'Admin') {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-sm text-[#67766e]">
        Access restricted.
      </div>
    );
  }

  const periodLabel =
    dateFrom || dateTo
      ? `${dateFrom ? formatDateOnly(dateFrom) : 'Start'} → ${dateTo ? formatDateOnly(dateTo) : 'Today'}`
      : 'All Time';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[20px] sm:text-[21px] font-bold text-[#17231d]">
            Manager Reports &amp; Video Tracking
          </h2>
          <p className="text-[13px] text-[#67766e]">
            Filter employee shooting and stage reports by date range, and search any Video ID for
            status &amp; timestamps.
          </p>
        </div>

        <span className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full bg-[#e8f5ee] border border-[#a9dfc2] text-[#145638] px-3 py-1 text-xs font-semibold shrink-0">
          <Calendar className="w-3.5 h-3.5" />
          <span>Period: {periodLabel}</span>
        </span>
      </div>

      {/* Period Date Range Filter & Role Filter */}
      <div className="bg-white border border-[#e4eae6] rounded-xl p-3.5 sm:p-4 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)] space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => {
            const active = p.id === '' ? !dateFrom && !dateTo : preset === p.id;
            return (
              <button
                key={p.id || 'all'}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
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

        <div className="grid grid-cols-2 lg:flex lg:flex-wrap items-end gap-2.5 sm:gap-3 pt-2.5 border-t border-[#edf2ef]">
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e] mb-1">
              From Date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => handleDateChange('from', e.target.value)}
              className="w-full min-w-0 rounded-lg border border-[#d9e3dd] bg-white px-2.5 sm:px-3 py-1.5 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e] mb-1">
              To Date
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => handleDateChange('to', e.target.value)}
              className="w-full min-w-0 rounded-lg border border-[#d9e3dd] bg-white px-2.5 sm:px-3 py-1.5 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
            />
          </div>

          <div className="col-span-2 sm:col-span-1 lg:w-auto">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e] mb-1">
              Role
            </label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as '' | Role)}
              className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-1.5 text-[13.5px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All Roles</option>
              {EMPLOYEE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1 lg:flex-1 lg:min-w-[180px]">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#67766e] mb-1">
              Filter Employee
            </label>
            <input
              type="text"
              value={empSearch}
              onChange={(e) => setEmpSearch(e.target.value)}
              placeholder="Employee name or Shooting ID..."
              className="w-full rounded-lg border border-[#d9e3dd] bg-white px-3 py-1.5 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
            />
          </div>

          {(dateFrom || dateTo || roleFilter || empSearch) && (
            <button
              type="button"
              onClick={resetFilters}
              className="col-span-2 lg:col-span-1 inline-flex items-center justify-center gap-1 rounded-lg border border-[#e4eae6] bg-[#f8faf9] hover:bg-[#eef2ef] text-[#47574e] px-3 py-2 text-xs font-semibold transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {isLoading && !data ? (
        <div className="py-16 text-center text-sm text-[#67766e]">Loading reports...</div>
      ) : error || !data ? (
        <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-center text-sm text-[#a23d38]">
          Unable to load reports.
        </div>
      ) : (
        <>
          {/* Period Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatsCard
              label="Shooted (Period)"
              value={data.summary.periodShooted}
              foot={`${data.summary.mainVideos} total main shoots`}
              icon="▣"
            />
            <StatsCard
              label="Edited (Period)"
              value={data.summary.periodEdited}
              foot="Editing tasks completed"
              icon="✎"
            />
            <StatsCard
              label="Checked & Cut"
              value={data.summary.periodChecked + data.summary.periodCut}
              foot={`${data.summary.periodChecked} checked · ${data.summary.periodCut} cut`}
              icon="✂"
            />
            <StatsCard
              label="Published (Period)"
              value={data.summary.periodPublished}
              foot={`${data.summary.publishedVideos} total · ${data.summary.inPipelineVideos} in pipeline`}
              icon="✓"
            />
          </div>

          {/* Employee Report Section */}
          <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)]">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
              <div>
                <h3 className="text-[16px] font-bold text-[#17231d]">
                  Employee Report ({periodLabel})
                </h3>
                <p className="text-xs text-[#67766e] mt-0.5">
                  Videos shooted and stage work completed by each employee during the selected
                  period. Tap <b>View</b> to inspect details.
                </p>
              </div>
              <span className="text-xs text-[#67766e]">
                {filteredEmployees.length} team member{filteredEmployees.length === 1 ? '' : 's'}
              </span>
            </div>

            {filteredEmployees.length === 0 ? (
              <EmptyState
                title="No employees match your filter"
                description="Clear the role or employee search filter."
              />
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="md:hidden space-y-2.5">
                  {paginatedEmployees.map((emp) => (
                    <div
                      key={emp._id}
                      className="rounded-xl border border-[#e4eae6] bg-[#fafcfb] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <b className="text-[14px] text-[#17231d]">{emp.name}</b>
                            {emp.employeeId && (
                              <span className="rounded bg-[#eef2ef] px-1.5 py-0.2 text-[10.5px] font-semibold text-[#47574e]">
                                {emp.employeeId}
                              </span>
                            )}
                            {!emp.active && (
                              <span className="rounded-full bg-[#fdebea] text-[#a23d38] px-2 py-0.5 text-[10px] font-semibold">
                                Inactive
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#67766e] truncate">{emp.email}</div>
                        </div>
                        <span className="rounded-md bg-white border border-[#dce5df] px-2 py-0.5 text-[11px] font-semibold text-[#314138] shrink-0">
                          {emp.role}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-lg bg-[#eef7f2] border border-[#cde8d7] py-1.5 px-1">
                          <div className="text-[10px] font-bold uppercase text-[#16734c]">
                            Shooted
                          </div>
                          <div className="text-sm font-bold text-[#145638]">
                            {emp.role === 'Shooting' || emp.shooted > 0 ? emp.shooted : '—'}
                          </div>
                        </div>
                        <div className="rounded-lg bg-white border border-[#e4eae6] py-1.5 px-1">
                          <div className="text-[10px] font-semibold uppercase text-[#67766e]">
                            Edited
                          </div>
                          <div className="text-sm font-bold text-[#17231d]">{emp.edited}</div>
                        </div>
                        <div className="rounded-lg bg-white border border-[#e4eae6] py-1.5 px-1">
                          <div className="text-[10px] font-semibold uppercase text-[#67766e]">
                            Checked
                          </div>
                          <div className="text-sm font-bold text-[#17231d]">{emp.checked}</div>
                        </div>
                        <div className="rounded-lg bg-white border border-[#e4eae6] py-1.5 px-1">
                          <div className="text-[10px] font-semibold uppercase text-[#67766e]">
                            Cut
                          </div>
                          <div className="text-sm font-bold text-[#17231d]">{emp.cut}</div>
                        </div>
                        <div className="rounded-lg bg-white border border-[#e4eae6] py-1.5 px-1">
                          <div className="text-[10px] font-semibold uppercase text-[#67766e]">
                            Published
                          </div>
                          <div className="text-sm font-bold text-[#17231d]">{emp.published}</div>
                        </div>
                        <div className="rounded-lg bg-white border border-[#e4eae6] py-1.5 px-1">
                          <div className="text-[10px] font-semibold uppercase text-[#67766e]">
                            Active Now
                          </div>
                          <div className="text-sm font-bold text-[#265796]">{emp.activeNow}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedEmpId(emp._id)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-2 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#16734c]" />
                        View Period Work ({emp.workItems.length})
                      </button>
                    </div>
                  ))}

                  <div className="rounded-xl border border-[#cde8d7] bg-[#f4fbf7] p-3 text-xs">
                    <div className="font-bold text-[#17231d] mb-1.5">
                      Period Totals ({filteredEmployees.length} employees)
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[#314138]">
                      <div>
                        Shooted: <b className="text-[#16734c]">{totals.shooted}</b>
                      </div>
                      <div>
                        Edited: <b>{totals.edited}</b>
                      </div>
                      <div>
                        Checked: <b>{totals.checked}</b>
                      </div>
                      <div>
                        Cut: <b>{totals.cut}</b>
                      </div>
                      <div>
                        Published: <b>{totals.published}</b>
                      </div>
                      <div>
                        Active: <b>{totals.activeNow}</b>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                          Employee
                        </th>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                          Role
                        </th>
                        <th className="text-center text-[11px] uppercase tracking-wider text-[#16734c] font-bold bg-[#eef7f2] py-2.5 px-3 border-b border-[#dcece3] whitespace-nowrap">
                          Videos Shooted
                        </th>
                        <th className="text-center text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                          Edited
                        </th>
                        <th className="text-center text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                          Checked
                        </th>
                        <th className="text-center text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                          Cut
                        </th>
                        <th className="text-center text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                          Published
                        </th>
                        <th className="text-center text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                          Active Now
                        </th>
                        <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                          Period Work
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedEmployees.map((emp) => (
                        <tr
                          key={emp._id}
                          className="hover:bg-[#fafcfb] border-b border-[#e4eae6] last:border-b-0"
                        >
                          <td className="py-3 px-3 whitespace-nowrap text-[13px]">
                            <div className="flex items-center gap-1.5">
                              <b className="text-[#17231d]">{emp.name}</b>
                              {emp.employeeId && (
                                <span className="rounded bg-[#eef2ef] px-1.5 py-0.2 text-[10.5px] font-semibold text-[#47574e]">
                                  {emp.employeeId}
                                </span>
                              )}
                              {!emp.active && (
                                <span className="rounded-full bg-[#fdebea] text-[#a23d38] px-2 py-0.5 text-[10px] font-semibold">
                                  Inactive
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#67766e]">{emp.email}</div>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap text-[13px] text-[#314138]">
                            {emp.role}
                          </td>

                          <td className="py-3 px-3 text-center bg-[#f8fcfa]">
                            {emp.role === 'Shooting' || emp.shooted > 0 ? (
                              <span className="inline-flex items-center justify-center min-w-[30px] rounded-full bg-[#e8f5ee] text-[#16734c] border border-[#a9dfc2] px-2.5 py-0.5 text-xs font-bold">
                                {emp.shooted}
                              </span>
                            ) : (
                              <span className="text-xs text-[#9aa8a0]">—</span>
                            )}
                          </td>

                          <td className="py-3 px-3 text-center text-[13px]">
                            <span className="font-semibold text-[#17231d]">{emp.edited}</span>
                            {emp.edited > 0 && emp.editedUniqueVideos !== emp.edited && (
                              <div className="text-[10.5px] text-[#67766e]">
                                {emp.editedUniqueVideos} videos
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 text-center text-[13px]">
                            <span className="font-semibold text-[#17231d]">{emp.checked}</span>
                            {emp.checked > 0 && (
                              <div className="text-[10.5px] text-[#67766e]">
                                {emp.checkedApproved} ok · {emp.checkedRework} rework
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 text-center text-[13px]">
                            <span className="font-semibold text-[#17231d]">{emp.cut}</span>
                            {emp.cutPartsCreated > 0 && (
                              <div className="text-[10.5px] text-[#67766e]">
                                {emp.cutPartsCreated} parts
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 text-center text-[13px] font-semibold text-[#17231d]">
                            {emp.published}
                          </td>

                          <td className="py-3 px-3 text-center text-[13px]">
                            {emp.activeNow > 0 ? (
                              <span className="inline-flex rounded-full bg-[#eaf2ff] text-[#265796] px-2 py-0.5 text-xs font-semibold">
                                {emp.activeNow}
                              </span>
                            ) : (
                              <span className="text-xs text-[#67766e]">0</span>
                            )}
                          </td>

                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedEmpId(emp._id)}
                              className="inline-flex items-center gap-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#16734c]" />
                              View ({emp.workItems.length})
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#f8faf9] border-t-2 border-[#dce5df] font-bold text-[13px] text-[#17231d]">
                        <td className="py-2.5 px-3" colSpan={2}>
                          Total ({filteredEmployees.length} employees)
                        </td>
                        <td className="py-2.5 px-3 text-center text-[#16734c]">{totals.shooted}</td>
                        <td className="py-2.5 px-3 text-center">{totals.edited}</td>
                        <td className="py-2.5 px-3 text-center">{totals.checked}</td>
                        <td className="py-2.5 px-3 text-center">{totals.cut}</td>
                        <td className="py-2.5 px-3 text-center">{totals.published}</td>
                        <td className="py-2.5 px-3 text-center">{totals.activeNow}</td>
                        <td className="py-2.5 px-3 text-right text-xs text-[#67766e]">
                          {totals.totalDone} total done
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <PaginationBar
                  page={safeEmpPage}
                  pageSize={EMP_PAGE_SIZE}
                  totalItems={filteredEmployees.length}
                  itemLabel="employees"
                  onPageChange={setEmpPage}
                />
              </>
            )}
          </div>

          {/* Search by Video ID & All Videos Status */}
          <VideoAuditPanel
            audits={data.videoAudits}
            periodFrom={dateFrom}
            periodTo={dateTo}
            onViewDetails={(vid) => setDetailsVideoId(vid)}
          />
        </>
      )}

      {/* Employee Period Work Breakdown Modal */}
      <Modal
        open={Boolean(selectedEmployee)}
        onClose={() => setSelectedEmpId(null)}
        maxWidthClass="max-w-[740px]"
      >
        {selectedEmployee && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-[#17231d]">
                  {selectedEmployee.name}{' '}
                  {selectedEmployee.employeeId ? `(${selectedEmployee.employeeId})` : ''}
                </h3>
                <p className="text-xs text-[#67766e]">
                  {selectedEmployee.role} · Period: <b>{periodLabel}</b>
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] text-[#16734c] px-3 py-1 text-xs font-bold">
                <Film className="w-3.5 h-3.5" />
                {selectedEmployee.workItems.length} item
                {selectedEmployee.workItems.length === 1 ? '' : 's'} in period
              </span>
            </div>

            {selectedEmployee.workItems.length === 0 ? (
              <EmptyState
                title="No completed shoots or tasks in this period"
                description="Try selecting a wider date range."
              />
            ) : (
              <>
                <div className="sm:hidden space-y-2">
                  {selectedEmployee.workItems.map((item, idx) => (
                    <div
                      key={`${item.videoId}-${item.stage}-${idx}`}
                      className="rounded-lg border border-[#e4eae6] bg-[#fafcfb] p-3 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#16734c]">{item.videoId}</div>
                          <div className="text-[13px] font-semibold text-[#17231d] break-words">
                            {item.title}
                          </div>
                        </div>
                        <StatusPill status={item.status} />
                      </div>
                      <div className="text-xs text-[#314138]">{item.actionLabel}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#67766e]">
                        <span>
                          {item.shootDate ? `Shoot: ${formatDateOnly(item.shootDate)} · ` : ''}
                          {formatDateTime(item.at)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEmpId(null);
                            setDetailsVideoId(item.videoId);
                          }}
                          className="rounded-md border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] px-2.5 py-1 text-xs font-semibold text-[#17231d]"
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden sm:block overflow-x-auto border border-[#e4eae6] rounded-lg">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2 px-3 border-b border-[#e4eae6]">
                          Video ID
                        </th>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2 px-3 border-b border-[#e4eae6]">
                          Video Title
                        </th>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2 px-3 border-b border-[#e4eae6]">
                          Activity
                        </th>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2 px-3 border-b border-[#e4eae6]">
                          Status
                        </th>
                        <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2 px-3 border-b border-[#e4eae6]">
                          Date &amp; Time
                        </th>
                        <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2 px-3 border-b border-[#e4eae6]">
                          View
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedEmployee.workItems.map((item, idx) => (
                        <tr
                          key={`${item.videoId}-${item.stage}-${idx}`}
                          className="hover:bg-[#fafcfb] border-b border-[#e4eae6] last:border-b-0"
                        >
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs font-bold text-[#16734c]">
                            {item.videoId}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-medium text-[#17231d]">
                            {item.title}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs text-[#314138]">
                            {item.actionLabel}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <StatusPill status={item.status} />
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs text-[#67766e]">
                            {item.shootDate && (
                              <div className="text-[#17231d] font-medium">
                                Shoot: {formatDateOnly(item.shootDate)}
                              </div>
                            )}
                            <div>{formatDateTime(item.at)}</div>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEmpId(null);
                                setDetailsVideoId(item.videoId);
                              }}
                              className="rounded-md border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] px-2.5 py-1 text-xs font-semibold text-[#17231d]"
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      <VideoDetailsModal
        videoId={detailsVideoId}
        onClose={() => setDetailsVideoId(null)}
        onSelectVideo={(vid) => setDetailsVideoId(vid)}
        onOpenTask={() => {}}
        onMutated={async () => {
          await mutate();
        }}
      />
    </div>
  );
}
