'use client';

import React from 'react';

interface EmptyStateProps {
  title?: string;
  description?: string;
}

export default function EmptyState({
  title = 'Nothing here yet',
  description = '',
}: EmptyStateProps) {
  return (
    <div className="text-center py-8 px-4 text-[#67766e]">
      <b className="block text-[#17231d] mb-1 text-sm">{title}</b>
      {description && <span className="text-xs">{description}</span>}
    </div>
  );
}
