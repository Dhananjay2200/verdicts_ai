import { categoryLine } from '../services/articleLabels';
import React from 'react';
import { ArrowUpRight, Gavel } from 'lucide-react';
import { deriveOutcome } from '../data/sampleVerdicts';
import { formatVerdictDate } from '../services/api';

export default function FeaturedVerdict({ article, onOpenArticle }) {
  if (!article) return null;
  const outcome = deriveOutcome(article);
  const isLegalNews =
    article.article_type === 'LEGAL_NEWS' ||
    (article.category || '').toLowerCase() === 'legal news';

  return (
    <section aria-label="Featured Verdict" className="py-6 sm:py-8">
      <div className="mb-4 pb-2 border-b-2 border-[#C9A227] flex items-end justify-between gap-4">
        <div>
          <span className="vd-label-sc block">Landmark Spotlight</span>
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-0.5">
            Key Precedent in Focus
          </h2>
        </div>
      </div>

      <article
        onClick={() => onOpenArticle?.(article)}
        className="vd-card p-6 sm:p-8 cursor-pointer transition-all hover:border-l-[3px] hover:border-l-[#C9A227]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-2 border-b lg:border-b-0 lg:border-r border-[var(--divider)] pb-4 lg:pb-0 lg:pr-6">
            <div className="vd-label-sc truncate">
              {article.case_name || 'Lead Opinion'}
            </div>
            <h3 className="font-editorial text-2xl sm:text-[26px] font-bold leading-[1.2] text-[var(--text-primary)]">
              {article.title}
            </h3>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-[4px] bg-[#7A1F2B] text-[#FBF8F1] font-bold uppercase tracking-wider text-[11px]">
                Featured · {outcome}
              </span>
              {isLegalNews && (
                <span className="px-2.5 py-0.5 rounded-[4px] bg-[#14213D] text-[#C9A227] font-bold uppercase tracking-wider text-[11px]">
                  Legal News
                </span>
              )}
              <span className="text-[var(--text-muted)] font-mono truncate max-w-[240px]">
                {article.citation || 'Precedent'}
              </span>
            </div>

            <p className="prose-measure text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed line-clamp-3">
              {article.key_holding || article.summary}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--divider)] text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5 text-[#C9A227] font-semibold truncate max-w-[240px]">
                <Gavel className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{categoryLine(article)}</span>
              </span>
              <span>{formatVerdictDate(article)}</span>
              <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-semibold">
                Read Full Brief <ArrowUpRight className="w-4 h-4 text-[#C9A227]" />
              </span>
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
