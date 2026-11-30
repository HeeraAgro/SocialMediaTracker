'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export default function Modal({
  open,
  onClose,
  title = 'AGRO MEDIA FLOW',
  maxWidthClass = 'max-w-[660px]',
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0b1710]/60 p-2 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-[14px] bg-white p-4 sm:p-6 shadow-2xl border border-[#e4eae6]`}
      >
        <div className="flex items-center justify-between border-b border-[#e4eae6] pb-3 mb-4">
          <span className="text-xs font-medium tracking-wide text-[#67766e]">{title}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg bg-[#f1f4f2] hover:bg-[#e4eae6] text-[#44544b] p-1.5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
