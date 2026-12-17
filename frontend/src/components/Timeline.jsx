import { categoryLine } from '../services/articleLabels';
import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { formatVerdictDate } from '../services/api';
import { deriveOutcome } from '../data/sampleVerdicts';

export default function Timeline({ articles = [], onOpenArticle }) {
  const sectionRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const stripX = useTransform(scrollYProgress, [0, 1], [36, -36]);

  const items = articles.slice(0, 5);
  if (!items.length) return null;

  return (
    <section ref={sectionRef} aria-label="Recent Rulings Timeline" className="py-10 sm:py-14 overflow-x-clip">
      <div className="flex items-baseline justify-between mb-6">
        <div>
          <span className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-brass)] font-semibold">
            Docket Chronology
          </span>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] mt-1">
            Recent Rulings Timeline
          </h2>
        </div>
      </div>

      {/* Gently curved SVG path behind the timeline cards */}
      <div className="relative overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 110"
          fill="none"
          className="hidden md:block w-full h-24 absolute top-1/2 -translate-y-1/2 left-0 pointer-events-none opacity-45"
          preserveAspectRatio="none"
        >
          <path
            d="M0,70 Q300,10 600,60 T1200,45"
            stroke="url(#brassArc)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <defs>
            <linearGradient id="brassArc" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="transparent" />
              <stop offset="25%" stopColor="#D9A845" />
              <stop offset="75%" stopColor="#E5484D" />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
          </defs>
        </svg>

        <motion.div
          style={shouldReduceMotion ? undefined : { x: stripX }}
          className="relative z-10 flex gap-4 overflow-x-auto no-scrollbar py-6 px-2 snap-x snap-mandatory max-w-full"
        >
          {items.map((art, idx) => {
            const curveOffsets = ['md:translate-y-3', 'md:-translate-y-2', 'md:translate-y-0', 'md:-translate-y-3', 'md:translate-y-2'];
            const offsetClass = curveOffsets[idx % curveOffsets.length];
            const outcome = deriveOutcome(art);

            return (
              <button
                key={art.id || art.slug}
                type="button"
                onClick={() => onOpenArticle?.(art)}
                className={`snap-start shrink-0 w-64 sm:w-72 text-left spatial-card rounded-[22px] p-4 space-y-2.5 cursor-pointer hover:border-[var(--accent-brass)]/50 transition-all ${offsetClass}`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-[var(--accent-brass)] font-semibold">
                    {formatVerdictDate(art)}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                    {outcome}
                  </span>
                </div>
                <div className="font-editorial text-base font-semibold leading-snug text-[var(--text-primary)] line-clamp-2">
                  {art.case_name || art.title}
                </div>
                <div className="text-xs text-[var(--text-muted)] truncate">
                  {categoryLine(art)}
                </div>
              </button>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
