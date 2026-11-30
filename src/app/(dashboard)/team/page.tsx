'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Search, X } from 'lucide-react';
import NewUserModal from '@/components/team/NewUserModal';
import EmptyState from '@/components/ui/EmptyState';
import PaginationBar from '@/components/ui/PaginationBar';
import { useUsers } from '@/hooks/useAdminData';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import api, { extractErrorMessage } from '@/lib/api';
import { EMPLOYEE_ROLES } from '@/lib/constants';
import { invalidateUserQueries, queryKeys } from '@/lib/queryKeys';
import { formatDateOnly } from '@/lib/workflowUtils';
import { IUser, Role } from '@/types';

const PAGE_SIZE = 15;

export default function TeamPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { users, isLoading, error, mutate } = useUsers();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<IUser | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | Role>('');
  const [statusFilter, setStatusFilter] = useState<'' | 'active' | 'inactive'>('');
  const [page, setPage] = useState(1);

  const toggleMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.patch<{ user: IUser }>(`/api/users/${id}`);
      return res.data.user;
    },
    onSuccess: (updatedUser) => {
      queryClient.setQueryData<{ users: IUser[] }>(queryKeys.users(), (prev) =>
        prev
          ? { users: prev.users.map((u) => (u._id === updatedUser._id ? updatedUser : u)) }
          : prev
      );
      showToast('Employee status updated');
      void invalidateUserQueries(queryClient);
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'Failed to update employee status'), 'error');
    },
  });

  const togglingId = toggleMutation.isPending ? toggleMutation.variables ?? null : null;

  const teamMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => u.role !== 'Admin')
      .filter((m) => {
        if (roleFilter && m.role !== roleFilter) return false;
        if (statusFilter === 'active' && !m.active) return false;
        if (statusFilter === 'inactive' && m.active) return false;
        if (q) {
          const hit = [m.name, m.email, m.phone, m.employeeId, m.role]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hit.includes(q)) return false;
        }
        return true;
      });
  }, [users, search, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(teamMembers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedMembers = useMemo(() => {
    const startIdx = (safePage - 1) * PAGE_SIZE;
    return teamMembers.slice(startIdx, startIdx + PAGE_SIZE);
  }, [teamMembers, safePage]);

  if (user?.role !== 'Admin') {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-sm text-[#67766e]">
        Access restricted.
      </div>
    );
  }

  const handleToggle = (id: string) => {
    if (toggleMutation.isPending) return;
    toggleMutation.mutate(id);
  };

  if (isLoading && !users.length) {
    return <div className="py-16 text-center text-sm text-[#67766e]">Loading team members...</div>;
  }

  if (error) {
    return (
      <div className="bg-white border border-[#e4eae6] rounded-xl p-6 text-center text-sm text-[#a23d38]">
        Unable to load team members.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] sm:text-[21px] font-bold text-[#17231d]">Team Members</h2>
          <p className="text-[13px] text-[#67766e]">
            Create, edit, activate or deactivate team accounts across all production roles.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setModalOpen(true);
          }}
          className="w-full sm:w-auto inline-flex items-center justify-center rounded-lg bg-[#16734c] hover:bg-[#105d3c] text-white font-semibold text-[13px] px-4 py-2.5 transition-colors"
        >
          ＋ Add Employee
        </button>
      </div>

      <div className="bg-white border border-[#e4eae6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(18,40,28,.05),0_6px_18px_rgba(18,40,28,.04)] space-y-4">
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2">
          <div className="relative sm:flex-1 sm:min-w-[210px] sm:max-w-[340px]">
            <Search className="w-4 h-4 text-[#67766e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone, or ID..."
              className="w-full rounded-lg border border-[#d9e3dd] bg-white pl-9 pr-8 py-2 text-[13.5px] outline-none focus:border-[#5fa382] focus:ring-2 focus:ring-[#e7f4ec]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#67766e] hover:text-[#17231d]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as '' | Role)}
              aria-label="Filter by role"
              className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-2.5 sm:px-3 py-2 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All roles</option>
              {EMPLOYEE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | 'active' | 'inactive')}
              aria-label="Filter by status"
              className="w-full sm:w-auto rounded-lg border border-[#dce5df] bg-white px-2.5 sm:px-3 py-2 text-[13px] sm:text-[13.5px] outline-none focus:border-[#5fa382]"
            >
              <option value="">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </div>

          {(search || roleFilter || statusFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setRoleFilter('');
                setStatusFilter('');
              }}
              className="w-full sm:w-auto rounded-lg border border-[#e4eae6] bg-[#f8faf9] hover:bg-[#eef2ef] text-[#47574e] px-3 py-2 text-xs font-semibold transition-colors"
            >
              Reset
            </button>
          )}
        </div>

        {teamMembers.length === 0 ? (
          <EmptyState
            title="No matching team members"
            description="Add a new employee or adjust your search filters."
          />
        ) : (
          <>
            {/* Mobile Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {paginatedMembers.map((m) => (
                <div
                  key={m._id}
                  className="rounded-xl border border-[#e4eae6] bg-[#fafcfb] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <b className="text-[14px] text-[#17231d]">{m.name}</b>
                        {m.employeeId && (
                          <span className="rounded bg-[#eef2ef] px-1.5 py-0.2 text-[10.5px] font-semibold text-[#47574e]">
                            {m.employeeId}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#314138] break-all mt-0.5">{m.email}</div>
                      {m.phone && <div className="text-xs text-[#67766e]">{m.phone}</div>}
                    </div>

                    {m.active ? (
                      <span className="inline-flex rounded-full bg-[#e8f5ee] text-[#16734c] px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-[#fdebea] text-[#a23d38] px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                        Inactive
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#67766e]">
                    <span className="rounded-md bg-white border border-[#dce5df] px-2 py-0.5 font-semibold text-[#314138]">
                      {m.role}
                    </span>
                    <span>
                      Joined: {m.joiningDate ? formatDateOnly(m.joiningDate) : '—'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUser(m);
                        setModalOpen(true);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-3 py-1.5 transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={togglingId === m._id}
                      onClick={() => handleToggle(m._id)}
                      className="flex-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] disabled:opacity-60 text-[#17231d] font-semibold text-xs px-3 py-1.5 transition-colors"
                    >
                      {togglingId === m._id ? '...' : m.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                      Name
                    </th>
                    <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                      Email &amp; Phone
                    </th>
                    <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                      Employee ID
                    </th>
                    <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                      Role
                    </th>
                    <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                      Joining Date
                    </th>
                    <th className="text-left text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                      Status
                    </th>
                    <th className="text-right text-[11px] uppercase tracking-wider text-[#67766e] font-semibold bg-[#f8faf9] py-2.5 px-3 border-b border-[#e4eae6] whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedMembers.map((m) => (
                    <tr
                      key={m._id}
                      className="hover:bg-[#fafcfb] border-b border-[#e4eae6] last:border-b-0"
                    >
                      <td className="py-3 px-3 whitespace-nowrap text-[13px]">
                        <b>{m.name}</b>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[13px]">
                        <div>{m.email}</div>
                        {m.phone && <div className="text-xs text-[#67766e]">{m.phone}</div>}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[13px]">
                        {m.employeeId || '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[13px]">{m.role}</td>
                      <td className="py-3 px-3 whitespace-nowrap text-xs text-[#67766e]">
                        {m.joiningDate ? formatDateOnly(m.joiningDate) : '—'}
                      </td>
                      <td className="py-3 px-3">
                        {m.active ? (
                          <span className="inline-flex rounded-full bg-[#e8f5ee] text-[#16734c] px-2.5 py-0.5 text-[11px] font-semibold">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-[#fdebea] text-[#a23d38] px-2.5 py-0.5 text-[11px] font-semibold">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(m);
                              setModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={togglingId === m._id}
                            onClick={() => handleToggle(m._id)}
                            className="rounded-[7px] bg-white border border-[#d9e2dc] hover:bg-[#f7faf8] disabled:opacity-60 text-[#17231d] font-semibold text-xs px-2.5 py-1.5 transition-colors"
                          >
                            {togglingId === m._id ? '...' : m.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={safePage}
              pageSize={PAGE_SIZE}
              totalItems={teamMembers.length}
              itemLabel="team members"
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <NewUserModal
        open={modalOpen}
        editingUser={editingUser}
        onClose={() => {
          setModalOpen(false);
          setEditingUser(null);
        }}
        onSaved={async () => {
          await mutate();
        }}
      />
    </div>
  );
}
