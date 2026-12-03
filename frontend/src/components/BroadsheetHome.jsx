import React, { useMemo, useState } from 'react';
import { Gavel, MapPin, Calendar, ArrowUpRight, Scale } from 'lucide-react';
import { formatVerdictDate } from '../services/api';
import { getShortCategoryLabel, getCategoryStyle } from '../utils/categories';
import PostEngagementBar from './PostEngagementBar';

const FALLBACK_COURTHOUSE_IMAGE =
  'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1200&auto=format&fit=crop';

function stripInlineMarkdown(text) {
  return String(text || '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\\+/g, '')
    .replace(/[*_`>#~[\]]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSummaryExcerpt(article) {
  if (article.key_holding && article.key_holding.trim()) {
    return stripInlineMarkdown(article.key_holding);
  }
  if (article.summary && article.summary.trim()) {
    return stripInlineMarkdown(article.summary);
  }
  if (article.meta_description && article.meta_description.trim()) {
    return stripInlineMarkdown(article.meta_description);
  }
  return 'Full judicial analysis, statutory context, and holding available in the complete opinion brief.';
}

function VerdictSpatialCard({
  article,
  isBookmarked,
  onToggleBookmark,
  onOpenArticle,
  onOpenComments,
  compact = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const catStyle = getCategoryStyle(article.category);
  const imgSrc = !imgFailed && article.primary_image_url ? article.primary_image_url : FALLBACK_COURTHOUSE_IMAGE;
  const dateStr = formatVerdictDate(article);
  const excerpt = getSummaryExcerpt(article);
  const isNews = article.article_type === 'LEGAL_NEWS';

  if (compact) {
    return (
      <article
        onClick={() => onOpenArticle(article)}
        className={`group spatial-card rounded-3xl p-3.5 sm:p-4 flex items-stretch gap-4 cursor-pointer ${catStyle.card}`}
      >
        <div className="w-28 sm:w-32 h-24 sm:h-28 rounded-2xl overflow-hidden bg-slate-900/10 shrink-0">
          <img
            src={imgSrc}
            alt={article.title}
            onError={() => setImgFailed(true)}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              {article.category && (
                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold truncate ${catStyle.badge}`}>
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${catStyle.dot}`} />
                  <span className="truncate">{getShortCategoryLabel(article.category)}</span>
                </span>
              )}
              {isNews && (
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                  Legal Wire
                </span>
              )}
            </div>

            <h3 className="font-editorial text-base sm:text-lg font-bold text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:text-[var(--accent)] transition-colors">
              {article.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)] mt-2">
            {article.jurisdiction && (
              <span className="inline-flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-[#F2B84B] shrink-0" />
                <span className="truncate">{article.jurisdiction}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1 shrink-0">
              <Calendar className="w-3 h-3" />
              {dateStr}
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
    );
  }

  return (
    <article
      onClick={() => onOpenArticle(article)}
      className={`group spatial-card rounded-3xl overflow-hidden flex flex-col justify-between cursor-pointer h-full ${catStyle.card}`}
    >
      <div>
        <div className="relative h-56 sm:h-64 m-2.5 rounded-2xl overflow-hidden bg-slate-900/10">
          <img
            src={imgSrc}
            alt={article.title}
            onError={() => setImgFailed(true)}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {isNews ? (
              <span className="px-2.5 py-1 rounded-full bg-rose-600/90 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wider">
                Breaking Wire
              </span>
            ) : article.is_landmark ? (
              <span className="px-2.5 py-1 rounded-full bg-[#26102F]/85 backdrop-blur-sm text-[#F2B84B] border border-[#F2B84B]/40 text-[10px] font-bold uppercase tracking-wider">
                Landmark Ruling
              </span>
            ) : null}
          </div>
        </div>

        <div className="p-5 sm:p-6 pt-3">
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            {article.category && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${catStyle.badge}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${catStyle.dot}`} />
                {getShortCategoryLabel(article.category)}
              </span>
            )}
            {article.citation && (
              <span className="px-2.5 py-1 rounded-full spatial-pill text-[11px] font-mono text-[var(--text-secondary)] truncate max-w-[160px]">
                {article.citation}
              </span>
            )}
          </div>

          <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug mb-2 group-hover:text-[var(--accent)] transition-colors">
            {article.title}
          </h3>

          {article.court && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] mb-2">
              <Gavel className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{article.court}</span>
            </div>
          )}

          <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
            {excerpt}
          </p>
        </div>
      </div>

      <div className="px-5 sm:px-6 pb-4 pt-2 flex flex-col border-t border-[var(--divider)]">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
          {article.jurisdiction && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#F2B84B]" />
              {article.jurisdiction}
            </span>
          )}
          <span className="inline-flex items-center gap-1 ml-auto">
            <Calendar className="w-3.5 h-3.5" />
            {dateStr}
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
  );
}

export default function BroadsheetHome({
  articles = [],
  onOpenArticle,
  onOpenComments,
  isBookmarked,
  onToggleBookmark,
}) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const { leadVerdict, leadCard, sideStack, remaining } = useMemo(() => {
    if (!articles.length) {
      return { leadVerdict: null, leadCard: null, sideStack: [], remaining: [] };
    }
    const hero =
      articles.find((a) => a.article_type === 'VERDICT_BRIEF' && a.is_landmark) ||
      articles.find((a) => a.article_type === 'VERDICT_BRIEF') ||
      articles[0];
    const rest = articles.filter((a) => a.id !== hero.id);
    return {
      leadVerdict: hero,
      leadCard: rest[0] || null,
      sideStack: rest.slice(1, 4),
      remaining: rest.slice(4),
    };
  }, [articles]);

  if (!leadVerdict) return null;

  const heroSrc = !heroImgFailed && leadVerdict.primary_image_url ? leadVerdict.primary_image_url : FALLBACK_COURTHOUSE_IMAGE;
  const heroCatStyle = getCategoryStyle(leadVerdict.category);
  const heroDate = formatVerdictDate(leadVerdict);
  const heroExcerpt = getSummaryExcerpt(leadVerdict);

  return (
    <div className="space-y-10">
      {/* Spatial Hero Featured Ruling */}
      <section aria-label="Featured Ruling">
        <article className="group relative w-full min-h-[410px] sm:min-h-[490px] rounded-[28px] overflow-hidden border border-white/80 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)] bg-slate-900">
          <img
            src={heroSrc}
            alt={leadVerdict.title}
            onError={() => setHeroImgFailed(true)}
            onClick={() => onOpenArticle(leadVerdict)}
            className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-700 cursor-pointer"
          />

          <div
            onClick={() => onOpenArticle(leadVerdict)}
            className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-900/40 to-transparent cursor-pointer"
          />

          <div className="relative z-10 flex flex-col justify-end min-h-[410px] sm:min-h-[490px] p-4 sm:p-7">
            <div
              onClick={() => onOpenArticle(leadVerdict)}
              className="spatial-glass-dark rounded-3xl p-5 sm:p-7 max-w-3xl cursor-pointer"
            >
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {leadVerdict.category && (
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold tracking-wide ${heroCatStyle.solid}`}>
                    {getShortCategoryLabel(leadVerdict.category)}
                  </span>
                )}
                {leadVerdict.jurisdiction && (
                  <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white text-xs font-medium">
                    {leadVerdict.jurisdiction}
                  </span>
                )}
                {leadVerdict.vote_split && (
                  <span className="px-3 py-1 rounded-full bg-[#F2B84B]/20 text-[#F2B84B] border border-[#F2B84B]/40 text-xs font-semibold">
                    {leadVerdict.vote_split}
                  </span>
                )}
              </div>

              <h1 className="font-editorial text-2xl sm:text-4xl lg:text-[42px] font-bold text-[#FFF8F1] leading-[1.15] mb-3 group-hover:text-[#F2B84B] transition-colors">
                {leadVerdict.title}
              </h1>

              <p className="text-white/85 text-sm sm:text-base leading-relaxed max-w-2xl mb-4 line-clamp-2">
                {heroExcerpt}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-white/80">
                {leadVerdict.court && (
                  <span className="inline-flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-[#F2B84B]" />
                    {leadVerdict.court}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#F2B84B]" />
                  {heroDate}
                </span>
                <span className="inline-flex items-center gap-1 text-[#F2B84B] font-semibold ml-auto">
                  Read Ruling
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>

              <PostEngagementBar
                article={leadVerdict}
                isBookmarked={isBookmarked?.(leadVerdict.slug)}
                onToggleBookmark={onToggleBookmark}
                onOpenComments={onOpenComments}
                variant="dark"
              />
            </div>
          </div>
        </article>
      </section>

      {/* Bento Grid: Lead Card + Side Compact Stack */}
      {leadCard && (
        <section aria-label="Latest Judicial Dispatches" className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className={`${sideStack.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} min-w-0`}>
              <VerdictSpatialCard
                article={leadCard}
                isBookmarked={isBookmarked?.(leadCard.slug)}
                onToggleBookmark={onToggleBookmark}
                onOpenArticle={onOpenArticle}
                onOpenComments={onOpenComments}
              />
            </div>

            {sideStack.length > 0 && (
              <div className="lg:col-span-5 flex flex-col justify-between gap-4 min-w-0">
                {sideStack.map((item) => (
                  <VerdictSpatialCard
                    key={item.id || item.slug}
                    article={item}
                    compact
                    isBookmarked={isBookmarked?.(item.slug)}
                    onToggleBookmark={onToggleBookmark}
                    onOpenArticle={onOpenArticle}
                    onOpenComments={onOpenComments}
                  />
                ))}
              </div>
            )}
          </div>

          {remaining.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {remaining.map((item, idx) => (
                <div
                  key={item.id || item.slug}
                  className={idx % 5 === 0 ? 'md:col-span-2 lg:col-span-2 min-w-0' : 'md:col-span-1 min-w-0'}
                >
                  <VerdictSpatialCard
                    article={item}
                    isBookmarked={isBookmarked?.(item.slug)}
                    onToggleBookmark={onToggleBookmark}
                    onOpenArticle={onOpenArticle}
                    onOpenComments={onOpenComments}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
