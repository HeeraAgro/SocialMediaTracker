'use client';

import React from 'react';
import { isHttpUrl } from '@/lib/workflowUtils';

interface PathOrLinkProps {
  value?: string | null;
  linkText?: string;
}

export default function PathOrLink({ value, linkText = '▶ Open link' }: PathOrLinkProps) {
  if (!value) return null;
  if (isHttpUrl(value)) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#16734c] font-semibold hover:underline break-all"
      >
        {linkText}
      </a>
    );
  }
  return (
    <code className="bg-[#f3f6f4] px-1.5 py-0.5 rounded text-xs font-mono text-[#17231d] break-all">
      {value}
    </code>
  );
}
