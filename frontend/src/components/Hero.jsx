import { categoryLine } from '../services/articleLabels';
import React from 'react';
import { Search, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import StampCard from './StampCard';

export default function Hero({
  searchQuery,
  onSearchChange,
  leadArticle,
  onInspectLead,
  layoutMode = 'Editorial Lead + 3-Card Rail',
}) {
  const shouldReduceMotion = useReducedMotion();
  const compactLayout = /compact|headline/i.test(layoutMode || '');

  return (
    <section className="relative pt-6 sm:pt-10 pb-8 sm:pb-12 border-b border-[var(--divider)]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left: Gelasio Masthead Headline & Search */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className={compactLayout ? 'lg:col-span-12 space-y-5' : 'lg:col-span-7 space-y-5'}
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

        </motion.div>

        {/* Right: Judgment Stamp Card */}
        {!compactLayout && (
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <StampCard
              outcome={leadArticle?.outcome || 'Featured'}
              docket={leadArticle?.citation && leadArticle.citation !== 'Citation not supplied' ? leadArticle.citation : 'Verdicts'}
              court={categoryLine(leadArticle)}
              onClick={() => leadArticle && onInspectLead?.(leadArticle)}
            />
          </div>
        )}
      </div>
    </section>
  );
}
