import { categoryLine } from '../services/articleLabels';
import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Clock, Calendar, Gavel, Scale, Globe2, Shield, Cpu } from 'lucide-react';
import { formatVerdictDate } from '../services/api';
import { computeReadTime, deriveOutcome } from '../data/sampleVerdicts';
import PostEngagementBar from './PostEngagementBar';

const OUTCOME_STYLES = {
  Upheld: 'bg-[#14213D]/90 text-[#C9A227] border-[#C9A227]/60',
  Overturned: 'bg-[#7A1F2B]/90 text-[#FBF8F1] border-[#FBF8F1]/30',
  Acquitted: 'bg-[#14213D]/90 text-[#FBF8F1] border-[#FBF8F1]/30',
};

function resolveImageUrl(article = {}) {
  return (
    article.primary_image_url ||
    article.image_url ||
    article.image ||
    article.thumbnail ||
    article.og_image ||
    ''
  );
}

function FallbackCategoryIcon({ article, isLegalNews }) {
  const text = `${article.category || ''} ${article.jurisdiction || ''}`.toLowerCase();
  const cls = 'w-12 h-12 text-[#C9A227]/60';
  if (isLegalNews) return <Scale className={cls} aria-hidden="true" />;
  if (text.includes('criminal') || text.includes('due process')) return <Gavel className={cls} aria-hidden="true" />;
  if (text.includes('international') || text.includes('global') || text.includes('treaty')) {
    return <Globe2 className={cls} aria-hidden="true" />;
  }
  if (text.includes('constitutional') || text.includes('human rights') || text.includes('free speech')) {
    return <Shield className={cls} aria-hidden="true" />;
  }
  if (text.includes('tech') || text.includes('ai') || text.includes('patent') || text.includes('privacy')) {
    return <Cpu className={cls} aria-hidden="true" />;
  }
  return <Scale className={cls} aria-hidden="true" />;
}

export default function VerdictCard({
  article,
  index = 0,
  isFeatured = false,
  isBookmarked,
  onToggleBookmark,
  onOpenArticle,
  onOpenComments,
}) {
  const cardRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const outcome = deriveOutcome(article);
  const isLegalNews =
    article.article_type === 'LEGAL_NEWS' ||
    (article.category || '').toLowerCase() === 'legal news';
  const badgeStyle = OUTCOME_STYLES[outcome] || OUTCOME_STYLES.Upheld;
  const dateStr = formatVerdictDate(article);
  const readTime = computeReadTime(article);
  const imageUrl = resolveImageUrl(article);
  const showFallback = !imageUrl || imgError;

  const courtLabel = categoryLine(article);
  const benchLabel = article.bench === 'Bench not specified' ? null : article.bench;
  const caseNoLabel = article.citation && article.citation !== 'Citation not supplied' ? article.citation : article.article_code;

  const handleMouseMove = (e) => {
    if (shouldReduceMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setSpot({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.35), ease: [0.22, 1, 0.36, 1] }}
      className={`h-full ${isFeatured ? 'md:col-span-2' : ''}`}
    >
      <article
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
        onClick={() => onOpenArticle?.(article)}
        className="group relative vd-card p-3.5 flex flex-col justify-between h-full cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-l-[3px] hover:border-l-[#C9A227] overflow-hidden"
      >
        {!shouldReduceMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: spot.active ? 1 : 0,
              background: `radial-gradient(240px circle at ${spot.x}% ${spot.y}%, rgba(201,162,39,0.08), transparent 65%)`,
            }}
          />
        )}

        <div className="relative z-10 space-y-3">
          {/* Thumbnail */}
          <div
            className={`relative w-full overflow-hidden rounded-[8px] bg-[#14213D] ${
              isFeatured ? 'aspect-[4/3] sm:aspect-[21/9]' : 'aspect-[4/3] sm:aspect-video'
            }`}
          >
            {!showFallback ? (
              <>
                {!imgLoaded && <div aria-hidden="true" className="absolute inset-0 bg-[#14213D]/20 animate-pulse" />}
                <img
                  src={imageUrl}
                  width={1280}
                  height={isFeatured ? 548 : 720}
                  alt={article.image_caption || article.title || 'Court ruling thumbnail'}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onLoad={() => setImgLoaded(true)}
                  onError={() => {
                    setImgError(true);
                    setImgLoaded(true);
                  }}
                  className={`w-full h-full object-cover transition-opacity duration-300 ${
                    imgLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-[#14213D]">
                <FallbackCategoryIcon article={article} isLegalNews={isLegalNews} />
              </div>
            )}

            <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center gap-1.5 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-[4px] border text-[11px] font-bold uppercase tracking-wider ${badgeStyle}`}>
                {outcome}
              </span>
              {isLegalNews && (
                <span className="px-2.5 py-0.5 rounded-[4px] bg-[#7A1F2B] text-[#FBF8F1] text-[11px] font-bold uppercase tracking-wider">
                  Breaking Legal News
                </span>
              )}
            </div>
          </div>

          {/* Judgment-Report Small-Caps Gold Label Row */}
          <div className="px-1 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#C9A227] break-words">
              {courtLabel}
              <div className="text-[var(--text-muted)] normal-case tracking-normal">
                {[benchLabel, dateStr, caseNoLabel].filter(Boolean).join(' \u00b7 ')}
              </div>
            </div>

            <h3 className="font-editorial text-xl sm:text-[22px] font-bold leading-[1.22] tracking-[-0.01em] text-[var(--text-primary)] line-clamp-3">
              {article.title}
            </h3>

            <p className="prose-measure text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
              {article.key_holding || article.summary || article.meta_description}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-4 mx-1 pt-3 border-t border-[var(--divider)] space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
            <span className="inline-flex items-center gap-1 truncate">
              <Calendar className="w-3 h-3 text-[#C9A227]" />
              {dateStr}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Clock className="w-3 h-3 text-[#C9A227]" />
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
