import { articleLabels } from '../services/articleLabels';
import AdBanner from './AdBanner';
import { useTranslations } from '../useTranslations';
import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft, Check, Copy, ExternalLink, Printer, MessageSquare, Send } from 'lucide-react';
import { fetchArticleBySlug, getArticleComments, postArticleComment, shareArticle } from '../services/api';
import { ArticleDetailSkeleton, BroadsheetErrorBanner } from './States';
import { getShortCategoryLabel, getCategoryStyle } from '../utils/categories';
import PostEngagementBar from './PostEngagementBar';

const FALLBACK_COURTHOUSE_IMAGE =
  'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1200&auto=format&fit=crop';

export default function ArticleDetail({
  slug,
  language = 'en',
  initialArticle = null,
  onBack,
  isBookmarked = false,
  onToggleBookmark,
}) {
  const [original, setArticle] = useState(initialArticle);
  const { localize, message, retry } = useTranslations(language, {view:'article', slug}, [], original?.content ? original : null);
  const article = React.useMemo(() => localize(original), [original, localize(original)?.content, localize(original)?.title, language]);
  const [loading, setLoading] = useState(!initialArticle || !initialArticle.content);
  const [error, setError] = useState(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [copiedCitation, setCopiedCitation] = useState(false);
  const [imageStage, setImageStage] = useState('primary');

  // Comments state
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentNotice, setCommentNotice] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Reading progress bar listener
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
      setScrollProgress(pct);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [slug]);

  // Fetch full article from backend by slug
  const loadFullArticle = async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const { article: fetched } = await fetchArticleBySlug(slug);
      setArticle(fetched);
      setImageStage('primary');
    } catch (err) {
      // If we already have initialArticle with full content, keep showing it cleanly
      if (!initialArticle?.content) {
        setError(err.message || 'Unable to load this ruling from the backend.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    loadFullArticle();
  }, [slug]);

  useEffect(() => {
    if (!article?.id) return;
    let active = true;
    setCommentsLoading(true);
    getArticleComments(article.id)
      .then((rows) => {
        if (active && Array.isArray(rows)) setComments(rows);
      })
      .catch(() => {
        if (active) setComments([]);
      })
      .finally(() => {
        if (active) setCommentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [article?.id]);

  // Dynamic SEO + AEO JSON-LD & Meta Tags per legal ruling
  useEffect(() => {
    if (!article) return;
    const prevTitle = document.title;
    const canonicalUrl = `https://verdicts.in/article/${article.slug}`;
    const seoDesc = article.meta_description || article.summary || '';
    document.title = `${article.title} | Verdicts AI`;

    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') || '';
    if (metaDesc && seoDesc) metaDesc.setAttribute('content', seoDesc);

    const canonicalEl = document.querySelector('link[rel="canonical"]');
    const prevCanonical = canonicalEl?.getAttribute('href') || '';
    if (canonicalEl) canonicalEl.setAttribute('href', canonicalUrl);

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'NewsArticle',
          headline: article.title,
          description: seoDesc,
          image: article.primary_image_url || undefined,
          datePublished: article.published_at || article.created_at,
          dateModified: article.updated_at || article.published_at || article.created_at,
          mainEntityOfPage: canonicalUrl,
          author: { '@type': 'Organization', name: 'Verdicts AI Editorial' },
          publisher: { '@type': 'Organization', name: 'Verdicts AI', url: 'https://verdicts.in' },
          about: [article.court, article.jurisdiction, article.category, article.citation].filter(Boolean),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://verdicts.in/' },
            { '@type': 'ListItem', position: 2, name: getShortCategoryLabel(article.category) || 'Rulings', item: canonicalUrl },
            { '@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl },
          ],
        },
      ],
    };

    const scriptEl = document.createElement('script');
    scriptEl.type = 'application/ld+json';
    scriptEl.id = 'verdict-seo-jsonld';
    scriptEl.textContent = JSON.stringify(jsonLd);
    document.getElementById('verdict-seo-jsonld')?.remove();
    document.head.appendChild(scriptEl);

    return () => {
      document.title = prevTitle;
      if (metaDesc) metaDesc.setAttribute('content', prevDesc);
      if (canonicalEl) canonicalEl.setAttribute('href', prevCanonical);
      document.getElementById('verdict-seo-jsonld')?.remove();
    };
  }, [article]);

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!article?.id || submittingComment) return;
    const name = authorName.trim();
    const body = commentText.trim();
    if (!name || !body) return;
    setSubmittingComment(true);
    setCommentNotice(null);
    try {
      const created = await postArticleComment(article.id, name, body);
      setComments((prev) => [created, ...prev]);
      setCommentText('');
      setCommentNotice({ type: 'success', text: 'Your comment has been posted!' });
    } catch (err) {
      setCommentNotice({ type: 'error', text: err.message || 'Could not post comment.' });
    } finally {
      setSubmittingComment(false);
    }
  };

  const shareUrl = `${window.location.origin}/article/${encodeURIComponent(article?.slug || slug)}`;
  const handleBottomShare = async (url) => {
    window.open(url, '_blank', 'noopener,noreferrer');
    if (article?.id) shareArticle(article.id).catch(() => {});
  };
  const handleBottomCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink('link');
      setTimeout(() => setCopiedLink(false), 2000);
      if (article?.id) shareArticle(article.id).catch(() => {});
    } catch {}
  };
  const handleBottomIG = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink('instagram');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
    if (article?.id) shareArticle(article.id).catch(() => {});
  };

  const handleCopyCitation = () => {
    if (!article) return;
    const text = `${article.case_name || article.title}, ${article.citation || ''} (${article.court || article.category || 'Verdicts'}).`;
    navigator.clipboard?.writeText(text);
    setCopiedCitation(true);
    setTimeout(() => setCopiedCitation(false), 2000);
  };

  if (loading && !article) {
    return <ArticleDetailSkeleton />;
  }

  if (error && !article) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-brass)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Broadsheet</span>
        </button>
        <BroadsheetErrorBanner message={error} onRetry={loadFullArticle} />
      </div>
    );
  }

  if (!article) return null;
  const { stored, court, category } = articleLabels(article);
  const subject = category || 'Uncategorized';
  const field = stored ? 'Court' : court ? 'Court type in headline' : 'Category';

  const isBreaking = article.article_type === 'LEGAL_NEWS' || article.is_landmark;
  const officialSourceUrl = article.source_url;
  const verdictSummary =
    article.key_holding || article.summary || article.meta_description || 'Official judicial record.';

  return (
    <>
      {/* Top Reading Progress Bar */}
      <div
        className="fixed top-0 left-0 right-0 h-1 bg-[var(--divider)] z-50"
        role="progressbar"
        aria-valuenow={Math.round(scrollProgress)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Reading progress"
      >
        <div
          className="h-full transition-[width] duration-75 bg-[#C9A227]"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <article className="max-w-4xl mx-auto spatial-glass rounded-[28px] overflow-hidden">
        {/* Top Utility Navigation */}
        <div className="px-4 sm:px-10 py-3.5 sm:py-4 border-b border-[var(--divider)] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-brass)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Rulings</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCitation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full spatial-pill text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-brass)] transition-colors cursor-pointer"
            >
              {copiedCitation ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              )}
              <span>{copiedCitation ? 'Citation Copied' : 'Copy Citation'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full spatial-pill text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-brass)] transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Article Header */}
        <header className="px-4 sm:px-10 pt-6 sm:pt-8 pb-5 sm:pb-6 border-b border-[var(--divider)] space-y-3.5 sm:space-y-4">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs">
            <span
              className={`px-2.5 py-0.5 rounded-full font-semibold ${getCategoryStyle(article.category).solid}`}
            >
              {getShortCategoryLabel(article.category) || 'Judicial Opinion'}
            </span>
            {(article.article_type === 'LEGAL_NEWS' ||
              (article.category || '').toLowerCase() === 'legal news') && (
              <span className="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold uppercase tracking-wider bg-sky-500/15 text-sky-400 border-sky-400/40">
                Legal News
              </span>
            )}
            {article.citation && (
              <>
                <span className="text-[var(--divider)]" aria-hidden="true">/</span>
                <span className="text-[var(--text-secondary)] font-mono break-words">{article.citation}</span>
              </>
            )}
          </div>

          <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight break-words">
            {article.title}
          </h1>

          {article.meta_description && (
            <p className="text-sm sm:text-lg text-[var(--text-secondary)] leading-relaxed">
              {article.meta_description}
            </p>
          )}
        </header>

        {/* Lead Courthouse Image (right after heading, auto-recovers on primary error) */}
        {imageStage !== 'none' && (
          <div className="px-4 sm:px-10 pt-5 sm:pt-6">
            <figure className="rounded-2xl overflow-hidden spatial-card">
              <img
                src={
                  imageStage === 'primary' && article.primary_image_url
                    ? article.primary_image_url
                    : FALLBACK_COURTHOUSE_IMAGE
                }
                alt={article.image_caption || article.title}
                referrerPolicy="no-referrer"
                onError={() =>
                  setImageStage((prev) =>
                    prev === 'primary' && article.primary_image_url ? 'fallback' : 'none'
                  )
                }
                className="w-full h-52 sm:h-80 lg:h-[420px] object-cover block"
              />
              {(article.image_caption || article.image_attribution) && (
                <figcaption className="px-4 py-2.5 text-xs text-[var(--text-secondary)] border-t border-[var(--divider)] flex flex-wrap items-center justify-between gap-2">
                  <span>{article.image_caption}</span>
                  {article.image_attribution && (
                    <span className="text-[var(--text-muted)]">{article.image_attribution}</span>
                  )}
                </figcaption>
              )}
            </figure>
          </div>
        )}

        {/* Verdict at a Glance Callout Box */}
        <div className="px-4 sm:px-10 pt-5 sm:pt-6">
          <section
            aria-label="Verdict at a Glance"
            className="spatial-card rounded-2xl border-l-4 border-l-[var(--accent-brass)] p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] pb-3">
              <h2 className="font-editorial text-lg font-bold text-[var(--accent-brass)]">
                Verdict at a Glance
              </h2>

              {officialSourceUrl && (
                <a
                  href={officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent-brass)] hover:opacity-90 text-[#0E1730] text-xs font-semibold transition-opacity"
                >
                  <span>View Official Document / Source</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div className={court ? '' : 'lg:col-span-2'}>
                <dt className="text-xs font-semibold text-[var(--text-muted)]">{field}</dt>
                <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{court || subject}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--text-muted)]">Decision Date</dt>
                <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{article.decision_date}</dd>
              </div>
              {court && <div>
                <dt className="text-xs font-semibold text-[var(--text-muted)]">Category</dt>
                <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{subject}</dd>
              </div>}
              <div>
                <dt className="text-xs font-semibold text-[var(--text-muted)]">Jurisdiction</dt>
                <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{article.jurisdiction}</dd>
              </div>
            </dl>

            {(article.vote_split || article.bench) && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2 border-t border-[var(--divider)]">
                {article.vote_split && (
                  <div>
                    <dt className="text-xs font-semibold text-[var(--text-muted)]">Decision Split</dt>
                    <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{article.vote_split}</dd>
                  </div>
                )}
                {article.bench && (
                  <div>
                    <dt className="text-xs font-semibold text-[var(--text-muted)]">Presiding Bench</dt>
                    <dd className="mt-0.5 text-[var(--text-primary)]">{article.bench}</dd>
                  </div>
                )}
              </dl>
            )}

            <div className="pt-2 border-t border-[var(--divider)]">
              <div className="text-xs font-semibold text-[var(--text-muted)] mb-1">Ruling / Summary</div>
              <p className="font-editorial text-sm sm:text-base text-[var(--text-primary)] leading-relaxed">
                {verdictSummary}
              </p>
            </div>
          </section>
          <AdBanner slot="sidebar" />
        </div>

        {/* High-Legibility Article Content */}
        <div className="px-4 sm:px-10 py-6 sm:py-10">
          <div className="max-w-2xl mx-auto text-base sm:text-lg leading-7 sm:leading-8 broadsheet-prose">
            {language !== 'en' && <p role="status" className="text-sm p-3 border-l-2 border-[#C9A227]">
              {message === 'waiting' ? 'Translating...' : message === 'quota' ? 'Translation quota reached. Showing English.' : message === 'unsupported' ? 'The translation provider does not support this language.' : message ? 'Translation unavailable. Showing the original where needed.' : 'Machine translation. Check the original judgment for authoritative wording.'}
              {message === 'unavailable' && <button className="underline ml-2" onClick={retry}>Retry</button>}
            </p>}
            <AdBanner slot="inArticle" />
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                table: ({ node, ...props }) => (
                  <div className="w-full overflow-x-auto my-6">
                    <table {...props} />
                  </div>
                ),
              }}
            >
              {article.content}
            </ReactMarkdown>
          </div>

          {/* Prominent Bottom Source CTA if backend provides an official URL */}
          {officialSourceUrl && (
            <div className="max-w-2xl mx-auto mt-10 pt-6 border-t border-[var(--divider)] flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm text-[var(--text-secondary)]">
                Primary court filing and source documentation
              </div>
              <a
                href={officialSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent-brass)] hover:opacity-90 text-[#0E1730] text-sm font-semibold transition-opacity"
              >
                <span>View Official Document / Source</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}

          {/* Tags Strip & Article Code */}
          <div className="max-w-2xl mx-auto mt-8 pt-6 border-t border-[var(--divider)] space-y-4">
            {article.tags_list && article.tags_list.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)] mr-1">Topics:</span>
                {article.tags_list.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-[8px] text-xs spatial-pill text-[var(--text-secondary)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Key Takeaways Box */}
            <div className="rounded-[8px] border border-[#C9A227]/45 bg-[#C9A227]/10 p-4 sm:p-5 space-y-2">
              <div className="vd-label-sc">Key Takeaways</div>
              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                {verdictSummary}
              </p>
            </div>

            {/* FAQ Accordion */}
            <details className="rounded-[8px] border border-[var(--divider)] p-4">
              <summary className="cursor-pointer font-editorial text-base font-bold text-[var(--text-primary)]">
                Frequently Asked Questions
              </summary>
              <div className="mt-3 space-y-2 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                <p>
                  <strong>{stored ? 'Which court is listed?' : 'What legal category does this article cover?'}</strong>{' '}
                  {stored || subject}.
                </p>
                <p>
                  <strong>Is this legal advice?</strong> No. General legal information, not legal advice. Consult a lawyer for your situation.
                </p>
              </div>
            </details>

            {/* Article Code & Legal Disclaimer */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] pt-2">
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                Article code: {article.article_code || `VD-${String(article.id || '0001').padStart(4, '0')}`}
              </span>
              <span>General legal information, not legal advice. Consult a lawyer for your situation.</span>
            </div>
          </div>

          {/* Engagement Bar + Share Icons + Reader Comments */}
          <div className="max-w-2xl mx-auto mt-10 pt-6 border-t border-[var(--divider)] space-y-6">
            <div className="spatial-pill rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
                    Share or Discuss this Ruling
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Like, share across social platforms, or leave a legal note below.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleBottomShare(`https://wa.me/?text=${encodeURIComponent(`${article.title} ${shareUrl}`)}`)}
                    title="Share on WhatsApp"
                    className="w-9 h-9 rounded-full spatial-pill text-[#25D366] flex items-center justify-center cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.2-4.96-4.4-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" /></svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBottomShare(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`)}
                    title="Share on Facebook"
                    className="w-9 h-9 rounded-full spatial-pill text-[#1877F2] flex items-center justify-center cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9v-2.89h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.77l-.44 2.89h-2.33v6.99C18.34 21.13 22 16.99 22 12z" /></svg>
                  </button>
                  <button
                    type="button"
                    onClick={handleBottomIG}
                    title="Share on Instagram"
                    className="w-9 h-9 rounded-full spatial-pill text-[#E4405F] flex items-center justify-center cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" /></svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBottomShare(`https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}&url=${encodeURIComponent(shareUrl)}`)}
                    title="Share on X (Twitter)"
                    className="w-9 h-9 rounded-full spatial-pill text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2H21.5l-7.11 8.13L22.75 22h-6.54l-5.12-6.7L5.23 22H1.97l7.6-8.69L1.5 2h6.7l4.63 6.12L18.244 2zm-1.14 18h1.8L7.23 3.9H5.3L17.104 20z" /></svg>
                  </button>
                  <button
                    type="button"
                    onClick={handleBottomCopy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--accent-brass)] text-[#0E1730] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    {copiedLink === 'link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink === 'link' ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
              </div>
              <PostEngagementBar
                article={article}
                isBookmarked={isBookmarked}
                onToggleBookmark={onToggleBookmark}
                onOpenComments={() => document.getElementById('comments-section')?.scrollIntoView({ behavior: 'smooth' })}
              />
            </div>

            <div id="comments-section" className="spatial-pill rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-5">
                <MessageSquare className="w-5 h-5 text-[var(--accent-brass)]" />
                <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)]">
                  Reader Comments ({comments.length})
                </h2>
              </div>

              <form onSubmit={handleCommentSubmit} className="space-y-3 mb-6">
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name"
                  maxLength={120}
                  required
                  style={{ background: 'var(--input-bg)' }}
                  className="w-full px-4 py-2.5 rounded-xl border border-[var(--pill-border)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-brass)]"
                />
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Share your legal commentary, perspective, or question..."
                  rows={3}
                  maxLength={2000}
                  required
                  style={{ background: 'var(--input-bg)' }}
                  className="w-full px-4 py-2.5 rounded-xl border border-[var(--pill-border)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-brass)]"
                />
                <div className="flex items-center justify-between gap-3">
                  {commentNotice ? (
                    <span className={`text-xs font-medium ${commentNotice.type === 'error' ? 'text-rose-500' : 'text-emerald-500'}`}>
                      {commentNotice.text}
                    </span>
                  ) : <span />}
                  <button
                    type="submit"
                    disabled={submittingComment}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[var(--accent-brass)] text-[#0E1730] text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submittingComment ? 'Posting...' : 'Post Comment'}
                  </button>
                </div>
              </form>

              {commentsLoading ? (
                <p className="text-sm text-[var(--text-secondary)]">Loading comments...</p>
              ) : comments.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">No comments yet. Be the first to share your thoughts!</p>
              ) : (
                <div className="space-y-3">
                  {comments.map((c) => (
                    <div key={c.id} className="p-4 rounded-xl border border-[var(--divider)]" style={{ background: 'var(--input-bg)' }}>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">{c.author_name}</span>
                        <span className="text-xs text-[var(--text-secondary)]">
                          {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line">{c.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
    </>
  );
}
