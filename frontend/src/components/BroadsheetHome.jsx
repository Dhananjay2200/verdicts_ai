import React, { useMemo, useState } from 'react';

const FALLBACK_COURTHOUSE_IMAGE =
  'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1200&auto=format&fit=crop';

function StatusPill({ article }) {
  const isNews = article.article_type === 'LEGAL_NEWS';
  const isLandmark = Boolean(article.is_landmark) && !isNews;

  if (isNews) {
    return (
      <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-[#991B1B] text-white">
        Breaking Verdict &amp; Wire
      </span>
    );
  }

  if (isLandmark) {
    return (
      <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-[#991B1B] text-white">
        Landmark Ruling
      </span>
    );
  }

  return (
    <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-[#1E3A5F] text-white">
      {article.status || 'Published'}
    </span>
  );
}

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

export default function BroadsheetHome({ articles = [], onOpenArticle }) {
  const [imageStage, setImageStage] = useState({});

  const { leadVerdict, docketsList, analysisCards, featuredGrid, archiveGrid } = useMemo(() => {
    if (!articles.length) {
      return {
        leadVerdict: null,
        docketsList: [],
        analysisCards: [],
        featuredGrid: [],
        archiveGrid: [],
      };
    }

    // Lead verdict: prefer landmark VERDICT_BRIEF, otherwise first article
    const lead =
      articles.find((a) => a.article_type === 'VERDICT_BRIEF' && a.is_landmark) ||
      articles.find((a) => a.article_type === 'VERDICT_BRIEF') ||
      articles[0];

    const remaining = articles.filter((a) => a.id !== lead.id);

    // Keep Left, Center, and Right front-page columns height-balanced so no empty column voids appear:
    // Left column: up to 7 Latest Dockets & Updates
    const newsItems = remaining.filter((a) => a.article_type === 'LEGAL_NEWS');
    const nonNewsItems = remaining.filter((a) => a.article_type !== 'LEGAL_NEWS');
    const leftPool = [...newsItems, ...nonNewsItems];
    const dockets = leftPool.slice(0, Math.min(7, Math.ceil(remaining.length / 2) || 0));
    const usedIds = new Set(dockets.map((d) => d.id));

    // Right column: up to 6 Analysis & Key Rulings
    const rightPool = remaining.filter((a) => !usedIds.has(a.id));
    const analysis = rightPool.slice(0, 6);
    analysis.forEach((a) => usedIds.add(a.id));

    // Center below Lead Verdict: up to 4 cards (clean 2x2 paired with the sidebars)
    const afterSidebars = remaining.filter((a) => !usedIds.has(a.id));
    const featured = afterSidebars.slice(0, 4);

    // Overflow Archive: full-width 4-column broadsheet section below (fills 100% width with zero empty space)
    const archive = afterSidebars.slice(4);

    return {
      leadVerdict: lead,
      docketsList: dockets,
      analysisCards: analysis,
      featuredGrid: featured,
      archiveGrid: archive,
    };
  }, [articles]);

  if (!leadVerdict) return null;

  const leadStage = imageStage[leadVerdict.id] || 'primary';
  const leadSrc =
    leadStage === 'primary' && leadVerdict.primary_image_url
      ? leadVerdict.primary_image_url
      : FALLBACK_COURTHOUSE_IMAGE;
  const showLeadImage = leadStage !== 'none';

  return (
    <div className="space-y-8">
      {/* Front-Page Balanced 3-Column Broadsheet (1-col phone, 2-col tablet sidebars, 3-col desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* LEFT COLUMN (25% desktop, 50% tablet): Latest Dockets & Updates */}
        <aside className="md:col-span-1 lg:col-span-3 order-2 lg:order-1 bg-[#FFFFFF] border border-[#D1D5DB] min-w-0">
          <div className="px-4 py-3 border-b-2 border-[#111827] flex items-center justify-between">
            <h2 className="font-serif-headline text-sm font-bold text-[#111827]">
              Latest Dockets &amp; Updates
            </h2>
            <span className="text-[11px] font-semibold text-[#991B1B]">
              {docketsList.length}
            </span>
          </div>

          {docketsList.length === 0 ? (
            <div className="p-4 text-xs text-[#4B5563]">
              Additional filings will appear here as new dockets are published.
            </div>
          ) : (
            <div className="divide-y divide-[#D1D5DB]">
              {docketsList.map((item) => (
                <article
                  key={item.id}
                  onClick={() => onOpenArticle(item)}
                  className="p-4 hover:bg-[#F8F9FA] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#4B5563] mb-1.5">
                    <span className="font-semibold text-[#1E3A5F] truncate">
                      {item.jurisdiction}
                    </span>
                    <span className="shrink-0">{item.decision_date}</span>
                  </div>

                  <h3 className="font-serif-headline text-[15px] font-bold text-[#111827] group-hover:text-[#1E3A5F] leading-snug">
                    {item.case_name || item.title}
                  </h3>

                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                    <span className="truncate">{item.court}</span>
                    {item.article_type === 'LEGAL_NEWS' && (
                      <span className="text-[#991B1B] font-semibold shrink-0">Breaking</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </aside>

        {/* CENTER COLUMN (50% desktop, 100% tablet/phone): Lead Landmark Verdict + Highlighted Bench Rulings */}
        <section className="md:col-span-2 lg:col-span-6 order-1 lg:order-2 space-y-5 sm:space-y-6 min-w-0">
          <article className="bg-[#FFFFFF] border border-[#D1D5DB] border-t-4 border-t-[#1E3A5F]">
            <div className="p-4 sm:p-7 space-y-4">
              {/* Status Pill & Citation */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <StatusPill article={leadVerdict} />
                  <span className="text-xs font-medium text-[#4B5563] break-words">
                    {leadVerdict.category}
                  </span>
                </div>
                <span className="text-xs font-medium text-[#4B5563]">
                  {leadVerdict.decision_date}
                </span>
              </div>

              {/* Lead Serif Headline */}
              <h1
                onClick={() => onOpenArticle(leadVerdict)}
                className="font-serif-headline text-xl sm:text-3xl font-bold text-[#111827] hover:text-[#1E3A5F] transition-colors leading-tight cursor-pointer break-words"
              >
                {leadVerdict.title}
              </h1>

              {/* Court & Citation Subline */}
              <div className="text-xs sm:text-sm text-[#4B5563] flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-[#111827]">{leadVerdict.court}</span>
                <span aria-hidden="true">/</span>
                <span>{leadVerdict.jurisdiction}</span>
                {leadVerdict.citation && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span className="break-words">{leadVerdict.citation}</span>
                  </>
                )}
              </div>

              {/* Lead Verdict Image (falls back cleanly to verified courthouse photo if primary URL fails) */}
              {showLeadImage && (
                <figure className="border border-[#D1D5DB] bg-[#F8F9FA]">
                  <img
                    key={`${leadVerdict.id}-${leadStage}`}
                    src={leadSrc}
                    alt={leadVerdict.image_caption || leadVerdict.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImageStage((prev) => ({
                        ...prev,
                        [leadVerdict.id]:
                          leadSrc !== FALLBACK_COURTHOUSE_IMAGE ? 'fallback' : 'none',
                      }))
                    }
                    className="w-full h-52 sm:h-72 lg:h-80 object-cover block"
                  />
                  {leadVerdict.image_caption && (
                    <figcaption className="px-3 py-2 text-xs text-[#4B5563] border-t border-[#D1D5DB] bg-[#FFFFFF]">
                      {leadVerdict.image_caption}
                    </figcaption>
                  )}
                </figure>
              )}

              {/* 2-3 Line Summary */}
              <p className="text-base text-[#4B5563] leading-relaxed line-clamp-3">
                {getSummaryExcerpt(leadVerdict)}
              </p>

              {/* Footer Action */}
              <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-4">
                <div className="text-xs text-[#4B5563]">
                  {leadVerdict.vote_split ? (
                    <span>
                      Bench Decision:{' '}
                      <strong className="font-semibold text-[#111827]">
                        {leadVerdict.vote_split}
                      </strong>
                    </span>
                  ) : (
                    <span>Full Judicial Brief</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenArticle(leadVerdict)}
                  className="px-4 py-2 bg-[#1E3A5F] hover:bg-[#162C49] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Read Full Ruling
                </button>
              </div>
            </div>
          </article>

          {/* Highlighted Bench Rulings (sized to stay aligned with sidebars) */}
          {featuredGrid.length > 0 && (
            <div className="bg-[#FFFFFF] border border-[#D1D5DB]">
              <div className="px-5 py-3 border-b border-[#D1D5DB] bg-[#F8F9FA]">
                <h2 className="font-serif-headline text-sm font-bold text-[#111827]">
                  Highlighted Bench Rulings
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-[#D1D5DB]">
                {featuredGrid.map((item) => (
                  <article
                    key={item.id}
                    onClick={() => onOpenArticle(item)}
                    className="bg-[#FFFFFF] p-5 hover:bg-[#F8F9FA] transition-colors cursor-pointer flex flex-col justify-between gap-3 group"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                        <span className="font-semibold text-[#1E3A5F] truncate">
                          {item.category}
                        </span>
                        <span className="shrink-0">{item.decision_date}</span>
                      </div>

                      <h3 className="font-serif-headline text-base font-bold text-[#111827] group-hover:text-[#1E3A5F] leading-snug">
                        {item.case_name || item.title}
                      </h3>

                      <p className="text-xs text-[#4B5563] leading-relaxed line-clamp-3">
                        {getSummaryExcerpt(item)}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                      <span className="truncate">{item.court}</span>
                      <span className="font-semibold text-[#1E3A5F] shrink-0">Read brief</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN (25% desktop, 50% tablet): Analysis & Key Rulings */}
        <aside className="md:col-span-1 lg:col-span-3 order-3 space-y-4 min-w-0">
          <div className="bg-[#FFFFFF] border border-[#D1D5DB]">
            <div className="px-4 py-3 border-b-2 border-[#111827] flex items-center justify-between">
              <h2 className="font-serif-headline text-sm font-bold text-[#111827]">
                Analysis &amp; Key Rulings
              </h2>
              <span className="text-[11px] font-semibold text-[#1E3A5F]">
                {analysisCards.length}
              </span>
            </div>

            {analysisCards.length === 0 ? (
              <div className="p-4 text-xs text-[#4B5563]">
                Select another topic or clear filters to explore additional precedent analyses.
              </div>
            ) : (
              <div className="divide-y divide-[#D1D5DB]">
                {analysisCards.map((item) => (
                  <article
                    key={item.id}
                    onClick={() => onOpenArticle(item)}
                    className="p-4 hover:bg-[#F8F9FA] transition-colors cursor-pointer space-y-2 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#1E3A5F] truncate">
                        {item.category}
                      </span>
                      {item.is_landmark && (
                        <span className="text-[10px] font-semibold text-[#991B1B] shrink-0">
                          Precedent
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif-headline text-[15px] font-bold text-[#111827] group-hover:text-[#1E3A5F] leading-snug">
                      {item.case_name || item.title}
                    </h3>

                    <p className="text-xs text-[#4B5563] leading-relaxed line-clamp-2">
                      {getSummaryExcerpt(item)}
                    </p>

                    <div className="pt-1 flex items-center justify-between gap-2 text-[11px] text-[#6B7280]">
                      <span className="truncate">{item.court}</span>
                      <span className="shrink-0">{item.decision_date}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Full-Width Broadsheet Archive Grid (uses 100% width with zero side voids) */}
      {archiveGrid.length > 0 && (
        <section className="bg-[#FFFFFF] border border-[#D1D5DB]">
          <div className="px-5 py-3.5 border-b-2 border-[#111827] bg-[#F8F9FA] flex items-center justify-between gap-3">
            <h2 className="font-serif-headline text-base font-bold text-[#111827]">
              Additional Archive Rulings &amp; Global Dispatches
            </h2>
            <span className="text-xs font-medium text-[#4B5563]">
              {archiveGrid.length} {archiveGrid.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-px bg-[#D1D5DB]">
            {archiveGrid.map((item) => (
              <article
                key={item.id}
                onClick={() => onOpenArticle(item)}
                className="bg-[#FFFFFF] p-4 sm:p-5 hover:bg-[#F8F9FA] transition-colors cursor-pointer flex flex-col justify-between gap-3 group min-w-0"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                    <span className="font-semibold text-[#1E3A5F] truncate">
                      {item.category}
                    </span>
                    <span className="shrink-0">{item.decision_date}</span>
                  </div>

                  <h3 className="font-serif-headline text-base font-bold text-[#111827] group-hover:text-[#1E3A5F] leading-snug">
                    {item.case_name || item.title}
                  </h3>

                  <p className="text-xs text-[#4B5563] leading-relaxed line-clamp-3">
                    {getSummaryExcerpt(item)}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#E5E7EB] flex items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                  <span className="truncate">{item.court}</span>
                  <span className="font-semibold text-[#1E3A5F] shrink-0">Read brief</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
