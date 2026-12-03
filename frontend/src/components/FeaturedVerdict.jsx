import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Gavel } from 'lucide-react';
import { deriveOutcome } from '../data/sampleVerdicts';
import { formatVerdictDate } from '../services/api';

export default function FeaturedVerdict({ article, onOpenArticle }) {
  const containerRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const foregroundY = useTransform(scrollYProgress, [0, 1], [24, -24]);
  const backgroundY = useTransform(scrollYProgress, [0, 1], [-12, 12]);

  if (!article) return null;
  const outcome = deriveOutcome(article);
  const isLegalNews =
    article.article_type === 'LEGAL_NEWS' ||
    (article.category || '').toLowerCase() === 'legal news';

  return (
    <section ref={containerRef} aria-label="Featured Verdict" className="py-8 sm:py-12">
      <div className="max-w-6xl mx-auto mb-6">
        <span className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-brass)] font-semibold">
          Landmark Spotlight
        </span>
        <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] mt-1">
          Key Precedent in Focus
        </h2>
      </div>
      <div className="relative max-w-6xl mx-auto">
        {/* Back Layer: Frosted Glass Summary Card */}
        <motion.div
          style={shouldReduceMotion ? undefined : { y: backgroundY }}
          onClick={() => onOpenArticle?.(article)}
          className="spatial-glass rounded-[32px] p-6 sm:p-10 lg:py-12 lg:pr-12 lg:pl-[380px] min-h-[250px] flex items-center cursor-pointer"
        >
          <div className="w-full space-y-4">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="px-3 py-1 rounded-full bg-[var(--accent-red)]/20 text-[var(--accent-red)] border border-[var(--accent-red)]/40 font-semibold uppercase tracking-wider">
                Featured · {outcome}
              </span>
              {isLegalNews && (
                <span className="px-3 py-1 rounded-full bg-sky-500/15 text-sky-400 border border-sky-400/40 font-semibold uppercase tracking-wider">
                  Legal News
                </span>
              )}
              <span className="text-[var(--text-muted)] font-mono truncate max-w-[220px]">
                {article.citation || 'Precedent'}
              </span>
            </div>

            <p className="prose-measure text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed line-clamp-3">
              {article.key_holding || article.summary}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--divider)] text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5 text-[var(--accent-brass)] font-medium truncate max-w-[220px]">
                <Gavel className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{article.court}</span>
              </span>
              <span>{formatVerdictDate(article)}</span>
              <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-semibold">
                Read Full Brief <ArrowUpRight className="w-4 h-4 text-[var(--accent-brass)]" />
              </span>
            </div>
          </div>
        </motion.div>

        {/* Foreground Layer: Floating Newsreader Case Title */}
        <motion.div
          style={shouldReduceMotion ? undefined : { y: foregroundY }}
          onClick={() => onOpenArticle?.(article)}
          className="relative lg:absolute lg:left-4 lg:top-1/2 lg:-translate-y-1/2 mt-4 lg:mt-0 lg:w-[340px] spatial-glass-elevated rounded-[26px] p-6 cursor-pointer z-20"
        >
          <div className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-brass)] font-semibold mb-2 truncate">
            {article.case_name || 'Lead Opinion'}
          </div>
          <h2 className="font-editorial text-xl sm:text-2xl lg:text-[26px] font-semibold tracking-[-0.02em] leading-[1.18] text-[var(--text-primary)] line-clamp-4">
            {article.title}
          </h2>
        </motion.div>
      </div>
    </section>
  );
}
