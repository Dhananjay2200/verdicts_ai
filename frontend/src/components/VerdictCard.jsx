import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion';
import { Clock, Calendar, Gavel, Scale, Globe2, Shield, Cpu } from 'lucide-react';
import { formatVerdictDate } from '../services/api';
import { computeReadTime, deriveOutcome } from '../data/sampleVerdicts';
import PostEngagementBar from './PostEngagementBar';

const OUTCOME_STYLES = {
  Upheld: 'bg-[#0E1730]/65 text-[var(--accent-brass)] border-[var(--accent-brass)]/50 backdrop-blur-md',
  Overturned: 'bg-[#0E1730]/65 text-[#FF8086] border-[var(--accent-red)]/55 backdrop-blur-md',
  Acquitted: 'bg-[#0E1730]/65 text-sky-300 border-sky-400/50 backdrop-blur-md',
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

function buildSrcSet(url) {
  if (!url || !url.includes('images.unsplash.com')) return undefined;
  const setWidth = (w) =>
    url.includes('w=') ? url.replace(/([?&])w=\d+/, `$1w=${w}`) : `${url}${url.includes('?') ? '&' : '?'}w=${w}`;
  return `${setWidth(640)} 640w, ${setWidth(960)} 960w, ${setWidth(1280)} 1280w`;
}

function FallbackCategoryIcon({ article, isLegalNews }) {
  const text = `${article.category || ''} ${article.jurisdiction || ''}`.toLowerCase();
  const cls = 'w-14 h-14 text-[var(--accent-brass)]/30';
  if (isLegalNews) return <Scale className={cls} aria-hidden="true" />;
  if (text.includes('criminal') || text.includes('due process')) return <Gavel className={cls} aria-hidden="true" />;
  if (text.includes('international') || text.includes('global') || text.includes('european') || text.includes('treaty')) {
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
  const imageUrl = resolveImageUrl(article);
  const showFallback = !imageUrl || imgError;
  const sourceLabel = article.source_name || article.court || article.jurisdiction || 'Court Record';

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
      className={`perspective-[1000px] h-full ${isFeatured ? 'md:col-span-2' : ''}`}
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
        className="group relative spatial-card rounded-[24px] p-3 flex flex-col justify-between h-full cursor-pointer transition-transform duration-200 hover:-translate-y-1.5 overflow-hidden"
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

        <div className="relative z-10 space-y-3">
          {/* Inset Floating Thumbnail Frame (12px inside glass border, 14px radius) */}
          <div
            className={`relative w-full overflow-hidden rounded-[14px] bg-gradient-to-br from-[#0E1730] via-[#132042] to-[#090F22] ${
              isFeatured ? 'aspect-[4/3] sm:aspect-[21/9]' : 'aspect-[4/3] sm:aspect-video'
            }`}
          >
            {!showFallback ? (
              <>
                {!imgLoaded && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-white/10 backdrop-blur-xs animate-pulse"
                  />
                )}
                <img
                  src={imageUrl}
                  srcSet={buildSrcSet(imageUrl)}
                  sizes={isFeatured ? '(min-width: 768px) 66vw, 100vw' : '(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw'}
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
                  className={`w-full h-full object-cover transition-all duration-500 ease-out ${
                    imgLoaded ? 'opacity-100' : 'opacity-0'
                  } ${shouldReduceMotion ? '' : 'group-hover:scale-105'}`}
                />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0E1730] via-[#132042] to-[#080E1E]">
                <FallbackCategoryIcon article={article} isLegalNews={isLegalNews} />
              </div>
            )}

            {/* Soft dark bottom gradient overlay for WCAG AA contrast */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080F22]/90 via-[#080F22]/35 to-transparent"
            />

            {/* Top-left frosted glass outcome + Legal News badges */}
            <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold uppercase tracking-wider ${badgeStyle}`}>
                  {outcome}
                </span>
                {isLegalNews && (
                  <span className="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold uppercase tracking-wider bg-[#0E1730]/65 text-sky-300 border-sky-400/50 backdrop-blur-md">
                    Legal News
                  </span>
                )}
              </div>
            </div>

            {/* Bottom-left source pill (+ featured headline on first card) */}
            <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 space-y-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#0E1730]/70 backdrop-blur-md border border-white/15 text-[11px] font-medium text-[#F3EFE6] max-w-full truncate">
                {sourceLabel}
              </span>
              {isFeatured && (
                <h3 className="font-editorial text-xl sm:text-2xl lg:text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#F3EFE6] line-clamp-2 drop-shadow-sm">
                  {article.title}
                </h3>
              )}
            </div>
          </div>

          {/* Card Text Body */}
          <div className="px-2 sm:px-3 space-y-2.5">
            {article.citation && (
              <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                {article.citation}
              </div>
            )}

            {!isFeatured && (
              <h3 className="font-editorial text-xl sm:text-[22px] font-semibold leading-[1.2] tracking-[-0.015em] text-[var(--text-primary)] line-clamp-3">
                {article.title}
              </h3>
            )}

            {/* Plain-English Summary (< 70ch) */}
            <p className="prose-measure text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
              {article.key_holding || article.summary || article.meta_description}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-4 mx-2 sm:mx-3 mb-2 pt-3 border-t border-[var(--divider)] space-y-2">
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
