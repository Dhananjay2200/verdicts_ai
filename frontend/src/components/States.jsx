import React from 'react';
import { AlertTriangle, RefreshCw, SearchX } from 'lucide-react';
import BrandLoader from './BrandLoader';

export function BroadsheetSkeleton() {
  return (
    <div className="space-y-6 py-6">
      <BrandLoader label="Loading latest judgments…" className="py-4" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 rounded-[8px] vd-card" />
        ))}
      </div>
    </div>
  );
}

export function ArticleDetailSkeleton() {
  return (
    <div className="max-w-4xl mx-auto vd-card p-6 sm:p-10 space-y-6">
      <BrandLoader label="Loading judgment brief…" className="py-10" />
    </div>
  );
}

export function BroadsheetEmptyState({ onResetFilters }) {
  return (
    <div className="vd-card p-10 sm:p-14 text-center max-w-xl mx-auto my-8">
      <div className="w-12 h-12 rounded-[8px] bg-[#C9A227]/15 text-[#C9A227] flex items-center justify-center mx-auto mb-4">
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
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#14213D] text-[#FBF8F1] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
      >
        Reset all filters
      </button>
    </div>
  );
}

export function BroadsheetErrorBanner({ message, onRetry }) {
  return (
    <div role="alert" className="vd-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#7A1F2B]/40">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[8px] bg-[#7A1F2B]/15 text-[#7A1F2B] flex items-center justify-center shrink-0">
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
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#14213D] text-[#FBF8F1] text-xs font-semibold cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
