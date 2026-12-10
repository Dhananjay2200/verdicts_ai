import React from 'react';
import { Search, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import StampCard from './StampCard';

export default function Hero({
  searchQuery,
  onSearchChange,
  leadArticle,
  onInspectLead,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="relative pt-6 sm:pt-10 pb-8 sm:pb-12 border-b border-[var(--divider)]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left: Gelasio Masthead Headline & Search */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7 space-y-5"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[8px] border border-[#C9A227]/45 bg-[#C9A227]/10 text-[11px] font-bold uppercase tracking-[0.12em] text-[#C9A227]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C9A227]" />
            <span>Verdicts · Plain-English Law</span>
          </div>

          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-[-0.02em] leading-[1.08] text-[var(--text-primary)]">
            Law, judgments &amp; legal news,{' '}
            <span className="underline decoration-[#C9A227] decoration-2 underline-offset-4">
              made clear.
            </span>
          </h1>

          <p className="prose-measure text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
            Supreme Court and High Court rulings, new laws, and landmark precedents—distilled in plain English with exact citations.
          </p>

          {/* Editorial Search Bar */}
          <div className="max-w-xl">
            <div className="relative vd-card p-1 flex items-center">
              <Search className="w-4 h-4 text-[#C9A227] ml-3.5 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search rulings, courts, citations, or laws…"
                aria-label="Search court rulings"
                className="w-full bg-transparent px-3 py-2.5 text-sm sm:text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="p-2 mr-1 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Right: Judgment Stamp Card */}
        <div className="lg:col-span-5 flex justify-center lg:justify-end">
          <StampCard
            outcome={leadArticle?.outcome || 'UPHELD'}
            docket={leadArticle?.citation || 'DOCKET NO. 2026-SC'}
            court={leadArticle?.court || 'Supreme Court of Record'}
            onClick={() => leadArticle && onInspectLead?.(leadArticle)}
          />
        </div>
      </div>
    </section>
  );
}
