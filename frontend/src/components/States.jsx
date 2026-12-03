import React from 'react';
import { AlertTriangle, RefreshCw, SearchX } from 'lucide-react';

export function BroadsheetSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="w-full h-[360px] rounded-[28px] spatial-glass" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 rounded-3xl spatial-card" />
        ))}
      </div>
    </div>
  );
}

export function ArticleDetailSkeleton() {
  return (
    <div className="max-w-4xl mx-auto spatial-glass rounded-[28px] p-6 sm:p-10 space-y-6 animate-pulse">
      <div className="h-6 w-40 rounded-full bg-slate-500/20" />
      <div className="h-10 w-3/4 rounded-xl bg-slate-500/20" />
      <div className="h-64 w-full rounded-2xl bg-slate-500/20" />
      <div className="space-y-3">
        <div className="h-4 w-full rounded bg-slate-500/20" />
        <div className="h-4 w-5/6 rounded bg-slate-500/20" />
        <div className="h-4 w-4/5 rounded bg-slate-500/20" />
      </div>
    </div>
  );
}

export function BroadsheetEmptyState({ onResetFilters }) {
  return (
    <div className="spatial-glass rounded-3xl p-10 sm:p-14 text-center max-w-xl mx-auto my-8">
      <div className="w-12 h-12 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mx-auto mb-4">
        <SearchX className="w-6 h-6" />
      </div>
      <h3 className="font-editorial text-2xl font-bold text-[var(--text-primary)] mb-2">
        No rulings match your filter
      </h3>
      <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-6">
        Try clearing your search query, jurisdiction, or category filter to view all published court decisions and legal news.
      </p>
      <button
        type="button"
        onClick={onResetFilters}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#6A3483] text-white text-sm font-semibold hover:bg-[#4A2160] transition-colors cursor-pointer"
      >
        Reset all filters
      </button>
    </div>
  );
}

export function BroadsheetErrorBanner({ message, onRetry }) {
  return (
    <div role="alert" className="spatial-glass rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-rose-500/40">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div>
          <h4 className="font-semibold text-[var(--text-primary)] text-sm">Unable to load rulings</h4>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#6A3483] text-white text-xs font-semibold hover:bg-[#4A2160] transition-colors shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
