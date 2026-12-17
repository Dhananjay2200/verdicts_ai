import { categoryLine } from '../services/articleLabels';
import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Gavel, Landmark, Scale, ShieldCheck } from 'lucide-react';
import { formatVerdictDate } from '../services/api';

const HIGH_COURT_STATES = [
  'All High Courts',
  'Delhi',
  'Bombay',
  'Madras',
  'Calcutta',
  'Karnataka',
  'Gujarat',
  'Allahabad',
];

function SectionHeader({ eyebrow, title }) {
  return (
    <div className="pb-2 mb-4 border-b-2 border-[#C9A227] flex items-end justify-between gap-4">
      <div>
        <span className="vd-label-sc block">{eyebrow}</span>
        <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[var(--text-primary)] mt-0.5">
          {title}
        </h2>
      </div>
    </div>
  );
}

function MiniReportCard({ article, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen?.(article)}
      className="w-full text-left vd-card p-4 space-y-2 hover:border-l-[3px] hover:border-l-[#C9A227] transition-all cursor-pointer"
    >
      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#C9A227] truncate">
        {categoryLine(article)} · {formatVerdictDate(article)}
      </div>
      <h3 className="font-editorial text-base sm:text-lg font-bold leading-snug text-[var(--text-primary)] line-clamp-2">
        {article.title}
      </h3>
      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
        {article.key_holding || article.summary}
      </p>
    </button>
  );
}

export default function VerdictsSections({ articles = [], onOpenArticle, onSelectCategory, onQuickSearch }) {
  const [hcState, setHcState] = useState('All High Courts');

  const supremeCourt = useMemo(
    () =>
      articles
        .filter((a) => `${a.court || ''} ${a.title || ''}`.toLowerCase().includes('supreme'))
        .slice(0, 3),
    [articles]
  );

  const highCourts = useMemo(() => {
    const base = articles.filter((a) => {
      const txt = `${a.court || ''} ${a.jurisdiction || ''} ${a.region || ''} ${a.title || ''}`.toLowerCase();
      if (hcState !== 'All High Courts') return txt.includes(hcState.toLowerCase());
      return txt.includes('high court') || !txt.includes('supreme');
    });
    if (hcState !== 'All High Courts') return base.slice(0, 3);
    return (base.length ? base : articles).slice(0, 3);
  }, [articles, hcState]);

  const newLaws = useMemo(
    () =>
      articles
        .filter((a) => /amendment|act|bill|bns|bnss|bsa|law|regulation/i.test(`${a.title} ${a.category}`))
        .slice(0, 3),
    [articles]
  );

  const explainers = useMemo(
    () =>
      articles
        .filter((a) => a.article_type !== 'LEGAL_NEWS')
        .slice(0, 3),
    [articles]
  );

  const landmarks = useMemo(
    () =>
      articles
        .filter((a) => a.is_landmark)
        .slice(0, 3),
    [articles]
  );

  const knowYourRights = useMemo(
    () =>
      articles
        .filter((a) => /right|constitutional|privacy|bail|freedom|citizen/i.test(`${a.title} ${a.category}`))
        .slice(0, 3),
    [articles]
  );

  if (articles.length === 0) return null;

  return (
    <div className="space-y-10 pt-2">
      {/* Supreme Court Today + High Courts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section aria-label="Supreme Court today">
          <SectionHeader eyebrow="Apex Bench" title="Supreme Court today" />
          <div className="space-y-3">
            {(supremeCourt.length ? supremeCourt : articles.slice(0, 3)).map((art) => (
              <MiniReportCard key={art.id || art.slug} article={art} onOpen={onOpenArticle} />
            ))}
          </div>
        </section>

        <section aria-label="High Courts">
          <SectionHeader eyebrow="State Benches" title="High Courts" />
          <div className="flex flex-wrap gap-1.5 mb-3">
            {HIGH_COURT_STATES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setHcState(st)}
                className={`px-2.5 py-1 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer ${
                  hcState === st
                    ? 'bg-[#14213D] text-[#FBF8F1] border border-[#C9A227]'
                    : 'spatial-pill text-[var(--text-secondary)] hover:border-[#C9A227]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {highCourts.length === 0 ? (
              <div className="vd-card p-6 text-center space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  No {hcState} High Court rulings in the current batch.
                </p>
                {onQuickSearch && (
                  <button
                    type="button"
                    onClick={() => onQuickSearch(hcState)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#14213D] text-[#FBF8F1] text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                  >
                    <span>Search all {hcState} rulings</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C9A227]" />
                  </button>
                )}
              </div>
            ) : (
              highCourts.map((art) => (
                <MiniReportCard key={art.id || art.slug} article={art} onOpen={onOpenArticle} />
              ))
            )}
          </div>
        </section>
      </div>

      {/* 4 Editorial Practice Blocks: New laws & amendments, Explainers, Landmark judgments, Know your rights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <section aria-label="New laws and amendments">
          <SectionHeader eyebrow="Legislation" title="New laws & amendments" />
          <div className="space-y-3">
            {(newLaws.length ? newLaws : articles.slice(0, 2)).map((art) => (
              <MiniReportCard key={art.id || art.slug} article={art} onOpen={onOpenArticle} />
            ))}
          </div>
        </section>

        <section aria-label="Legal Explainers">
          <SectionHeader eyebrow="Plain English" title="Explainers" />
          <div className="space-y-3">
            {(explainers.length ? explainers : articles.slice(0, 2)).map((art) => (
              <MiniReportCard key={art.id || art.slug} article={art} onOpen={onOpenArticle} />
            ))}
          </div>
        </section>

        <section aria-label="Landmark judgments">
          <SectionHeader eyebrow="Precedents" title="Landmark judgments" />
          <div className="space-y-3">
            {(landmarks.length ? landmarks : articles.slice(0, 2)).map((art) => (
              <MiniReportCard key={art.id || art.slug} article={art} onOpen={onOpenArticle} />
            ))}
          </div>
        </section>

        <section aria-label="Know your rights">
          <SectionHeader eyebrow="Citizen Guide" title="Know your rights" />
          <div className="space-y-3">
            {(knowYourRights.length ? knowYourRights : articles.slice(0, 2)).map((art) => (
              <MiniReportCard key={art.id || art.slug} article={art} onOpen={onOpenArticle} />
            ))}
          </div>
          {onSelectCategory && (
            <button
              type="button"
              onClick={() => onSelectCategory('Constitutional')}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#C9A227] hover:underline cursor-pointer"
            >
              <span>Explore Constitutional Rights</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
