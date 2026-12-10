import React from 'react';

export default function BrandLoader({ label = 'Loading Verdicts…', className = '' }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-3 ${className}`}>
      <img src="/brand/loader.svg" alt="" width={64} height={64} className="w-16 h-16" />
      {label && <span className="text-xs font-medium text-[var(--text-muted)]">{label}</span>}
    </div>
  );
}
