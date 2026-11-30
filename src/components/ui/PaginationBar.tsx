'use client';

import React from 'react';

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
}

export default function PaginationBar({
  page,
  pageSize,
  totalItems,
  itemLabel = 'items',
  onPageChange,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalItems);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 mt-3 border-t border-[#e4eae6] text-xs text-[#67766e]">
      <span>
        Showing <b>{startIdx + 1}</b>–<b>{endIdx}</b> of <b>{totalItems}</b> {itemLabel}
      </span>
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="rounded-[7px] border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] disabled:opacity-50 px-2.5 py-1 font-semibold text-[#17231d] transition-colors"
        >
          Previous
        </button>
        <span className="px-1.5 font-medium text-[#17231d]">
          Page {safePage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="rounded-[7px] border border-[#d9e2dc] bg-white hover:bg-[#f7faf8] disabled:opacity-50 px-2.5 py-1 font-semibold text-[#17231d] transition-colors"
        >
          Next
        </button>
      </div>
    </div>
  );
}
