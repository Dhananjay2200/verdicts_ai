import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion';
import { Clock, Calendar, Gavel } from 'lucide-react';
import { formatVerdictDate } from '../services/api';
import { computeReadTime, deriveOutcome } from '../data/sampleVerdicts';
import PostEngagementBar from './PostEngagementBar';

const OUTCOME_STYLES = {
  Upheld: 'bg-[var(--accent-brass)]/20 text-[var(--accent-brass)] border-[var(--accent-brass)]/45',
  Overturned: 'bg-[var(--accent-red)]/20 text-[var(--accent-red)] border-[var(--accent-red)]/45',
  Acquitted: 'bg-sky-400/15 text-sky-300 border-sky-400/40',
};

export default function VerdictCard({
  article,
  index = 0,
  isBookmarked,
  onToggleBookmark,
  onOpenArticle,
  onOpenComments,
}) {
  const cardRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [6, -6]), { stiffness: 220, damping: 24 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-7, 7]), { stiffness: 220, damping: 24 });

  const outcome = deriveOutcome(article);
  const isLegalNews =
    article.article_type === 'LEGAL_NEWS' ||
    (article.category || '').toLowerCase() === 'legal news';
  const badgeStyle = OUTCOME_STYLES[outcome] || OUTCOME_STYLES.Upheld;
  const dateStr = formatVerdictDate(article);
  const readTime = computeReadTime(article);

  const handleMouseMove = (e) => {
    if (shouldReduceMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    mouseX.set(px - 0.5);
    mouseY.set(py - 0.5);
    setSpot({ x: px * 100, y: py * 100, active: true });
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    setSpot((s) => ({ ...s, active: false }));
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Math.min(0.45 + index * 0.06, 0.9), ease: [0.22, 1, 0.36, 1] }}
      className="perspective-[1000px] h-full"
    >
      <article
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={() => onOpenArticle?.(article)}
        style={
          shouldReduceMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        className="relative spatial-card rounded-[24px] p-5 sm:p-6 flex flex-col justify-between h-full cursor-pointer transition-transform duration-200 hover:-translate-y-1.5 overflow-hidden"
      >
        {/* Moving specular highlight following cursor */}
        {!shouldReduceMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: spot.active ? 1 : 0,
              background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(255,255,255,0.14), transparent 65%)`,
            }}
          />
        )}

        <div className="relative z-10 space-y-3.5">
          {/* Outcome Badge + News Tag + Docket */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold uppercase tracking-wider ${badgeStyle}`}>
                {outcome}
              </span>
              {isLegalNews && (
                <span className="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold uppercase tracking-wider bg-sky-500/15 text-sky-400 border-sky-400/40">
                  Legal News
                </span>
              )}
            </div>
            {article.citation && (
              <span className="text-[11px] font-mono text-[var(--text-muted)] truncate max-w-[140px]">
                {article.citation}
              </span>
            )}
          </div>

          {/* Newsreader Serif Headline */}
          <h3 className="font-editorial text-xl sm:text-[22px] font-semibold leading-[1.2] tracking-[-0.015em] text-[var(--text-primary)] line-clamp-3">
            {article.title}
          </h3>

          {/* Plain-English Summary (< 70ch) */}
          <p className="prose-measure text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
            {article.key_holding || article.summary || article.meta_description}
          </p>
        </div>

        <div className="relative z-10 mt-5 pt-3.5 border-t border-[var(--divider)] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-brass)] truncate">
            <Gavel className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{article.court || article.jurisdiction}</span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {dateStr}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {readTime}
            </span>
          </div>

          <PostEngagementBar
            article={article}
            isBookmarked={isBookmarked}
            onToggleBookmark={onToggleBookmark}
            onOpenComments={onOpenComments}
          />
        </div>
      </article>
    </motion.div>
  );
}
