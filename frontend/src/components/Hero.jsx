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
    <section className="relative pt-6 sm:pt-10 pb-10 sm:pb-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left: Confident Newsreader Serif Headline & Glass Pill Search */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full spatial-pill text-xs font-medium text-[var(--accent-brass)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-brass)]" />
            <span>Quiet Courtroom · Plain-English Law</span>
          </div>

          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[58px] font-semibold tracking-[-0.025em] leading-[1.06] text-[var(--text-primary)]">
            Court rulings, translated into{' '}
            <span className="italic text-[var(--accent-brass)]">plain English.</span>
          </h1>

          <p className="prose-measure text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
            Every major appellate decision, constitutional shift, and landmark verdict—distilled without legalese, backed by exact citations.
          </p>

          {/* Glass Pill Search Bar */}
          <div className="max-w-xl">
            <div className="relative spatial-glass rounded-full p-1.5 flex items-center">
              <Search className="w-4 h-4 text-[var(--accent-brass)] ml-4 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search rulings, courts, citations, or topics…"
                aria-label="Search court rulings"
                className="w-full bg-transparent px-3.5 py-2.5 text-sm sm:text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="p-2 mr-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Right: 3D Floating Verdict Stamp */}
        <div className="lg:col-span-5 flex justify-center lg:justify-end">
          <StampCard
            outcome={leadArticle?.outcome || 'UPHELD'}
            docket={leadArticle?.citation || 'DOCKET NO. 2026-SC'}
            court={leadArticle?.court || 'Apex Court of Record'}
            onClick={() => leadArticle && onInspectLead?.(leadArticle)}
          />
        </div>
      </div>
    </section>
  );
}
