import { categoryLine } from '../services/articleLabels';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, Gavel, Landmark, Scale, ShieldCheck } from 'lucide-react';
import { formatVerdictDate } from '../services/api';

import { highCourt, inState, states } from '../services/india';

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

export default function VerdictsSections({ articles = [], onOpenArticle, onSelectCategory, onQuickSearch, showSupremeCourtStrip = true }) {
  const [hcState, setHcState] = useState('All High Courts');
  const [hcOpen, setHcOpen] = useState(false);
  const hcRef = useRef(null);

  useEffect(() => {
    if (!hcOpen) return;
    const onPointerDown = (e) => {
      if (hcRef.current && !hcRef.current.contains(e.target)) setHcOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setHcOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [hcOpen]);

  const supremeCourt = useMemo(
    () =>
      articles
        .filter((a) => `${a.court || ''} ${a.title || ''}`.toLowerCase().includes('supreme'))
        .slice(0, 3),
    [articles]
  );

  const highCourts = useMemo(() => {
    return articles.filter(a => highCourt(a) && (hcState === 'All High Courts' || inState(a, hcState))).slice(0, 3);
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
      <div className={`grid grid-cols-1 ${showSupremeCourtStrip ? 'lg:grid-cols-2' : ''} gap-8`}>
        {showSupremeCourtStrip && (
          <section aria-label="Supreme Court today">
            <SectionHeader eyebrow="Apex Bench" title="Supreme Court today" />
            <div className="space-y-3">
              {(supremeCourt.length ? supremeCourt : articles.slice(0, 3)).map((art) => (
                <MiniReportCard key={art.id || art.slug} article={art} onOpen={onOpenArticle} />
              ))}
            </div>
          </section>
        )}

        <section aria-label="High Courts">
          <SectionHeader eyebrow="State Benches" title="High Courts" />
          <div ref={hcRef} className="relative mb-3">
            <button
              type="button"
              onClick={() => setHcOpen((o) => !o)}
              aria-label="High Courts by Indian state or territory"
              aria-expanded={hcOpen}
              aria-haspopup="listbox"
              className="spatial-pill w-full px-3.5 py-2 rounded-lg text-sm font-medium text-[var(--text-primary)] flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="truncate">{hcState}</span>
              <ChevronDown
                size={15}
                className={`shrink-0 text-[#C9A227] transition-transform duration-150 ${hcOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {hcOpen && (
              <div
                role="listbox"
                aria-label="High Courts by Indian state or territory"
                className="vd-card absolute left-0 right-0 mt-1.5 z-30 rounded-lg border border-[var(--pill-border)] shadow-xl max-h-[55vh] overflow-y-auto overscroll-contain p-1.5 space-y-0.5"
              >
                {['All High Courts', ...states].map((state) => {
                  const active = hcState === state;
                  return (
                    <button
                      key={state}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setHcState(state);
                        setHcOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-md text-xs sm:text-sm transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#C9A227] text-[#14213D] font-semibold'
                          : 'text-[var(--text-primary)] hover:bg-[#C9A227]/15'
                      }`}
                    >
                      {state}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="space-y-3">
            {highCourts.length === 0 ? (
              <div className="vd-card p-6 text-center space-y-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  No High Court rulings{hcState === 'All High Courts' ? '' : ' for ' + hcState} in the current batch.
                </p>
                {onQuickSearch && (
                  <button
                    type="button"
                    onClick={() => onQuickSearch(hcState === 'All High Courts' ? 'High Court' : hcState)}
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
