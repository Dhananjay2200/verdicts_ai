import { highCourt, inState, states } from './services/india';
import { categoryLine } from './services/articleLabels';
import AdBanner, { AdsProvider } from './components/AdBanner';
import { labels } from './legalLabels';
import { publicSiteConfig, useGoogleAnalytics } from './services/googleAnalytics';
import { prepareTranslation, useTranslations } from './useTranslations';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import CategoryRail from './components/CategoryRail';
import VerdictCard from './components/VerdictCard';
import FeaturedVerdict from './components/FeaturedVerdict';
import Timeline from './components/Timeline';
import Footer from './components/Footer';
import BrandLoader from './components/BrandLoader';
import VerdictsSections from './components/VerdictsSections';
const ArticleDetail = lazy(() => import('./components/ArticleDetail'));
import PrivacyPolicyPage from './components/PrivacyPolicyPage';
import TrustPage from './components/TrustPage';
import RequestSourcePage from './components/RequestSourcePage';
import CookieConsentBanner from './components/CookieConsentBanner';
import {
  BroadsheetEmptyState,
  BroadsheetSkeleton,
} from './components/States';
const AdminPortal = lazy(() => import('./views/AdminPortal'));
import AdminLoginGate from './components/AdminLoginGate';
import ReaderLoginModal from './components/ReaderLoginModal';
import { mapToRailCategory } from './data/sampleVerdicts';
import {
  API_BASE_URL,
  computeArticlesSignature,
  fetchArticles,
  fetchPublishingStats,
  fetchTopics,
  logoutAdmin,
  getStoredAdminSession,
  getReaderSession,
  logoutReader,
  subscribeCatalogUpdates,
} from './services/api';
import { Bookmark, Trash2, X, ArrowLeft, ChevronLeft, ChevronRight, ArrowUp } from 'lucide-react';

const THEME_KEY = 'verdicts_ai_theme';
const BOOKMARKS_KEY = 'verdicts_ai_bookmarks';

function loadInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  } catch {
    return 'light';
  }
}

function loadSavedBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function parseRoute() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const hash = window.location.hash.toLowerCase();

  if (window.location.hostname === 'admin.verdicts.in') {
    return { view: 'admin', slug: null };
  }

  const articleMatch = path.match(/\/article\/([^/]+)$/);
  if (articleMatch) {
    return { view: 'article', slug: decodeURIComponent(articleMatch[1]) };
  }

  if (path === '/rulings' || path.endsWith('/rulings')) {
    return { view: 'rulings', slug: null };
  }

  if (path === '/privacy-policy' || path === '/privacy') {
    return { view: 'privacy', slug: null };
  }

  if (path === '/request-source') {
    return { view: 'request-source', slug: null };
  }

  const trustMatch = path.match(/^\/(editorial-policy|corrections|terms|disclaimer|grievance|credits)$/);
  if (trustMatch) {
    return { view: 'trust', slug: trustMatch[1] };
  }

  return { view: 'home', slug: null };
}

export default function App() {
  const [route, setRoute] = useState(parseRoute);
  const [cookieBannerOpen, setCookieBannerOpen] = useState(() => {
    try {
      return !localStorage.getItem('vd_cookie_consent');
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState(loadInitialTheme);
  const [bookmarks, setBookmarks] = useState(loadSavedBookmarks);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [rulingsPage, setRulingsPage] = useState(1);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [reader, setReader] = useState(null);
  const [readerLoginOpen, setReaderLoginOpen] = useState(false);

  useEffect(() => {
    if (window.location.hostname === "admin.verdicts.in") return;
    getReaderSession().then(setReader).catch(() => setReader(null));
  }, []);

  const handleReaderLogin = useCallback((user) => {
    setReader(user);
    setReaderLoginOpen(false);
  }, []);

  const handleReaderLogout = useCallback(async () => {
    await logoutReader();
    setReader(null);
  }, []);

  useEffect(() => {
    const onScroll = () => setShowScrollTop((window.scrollY || 0) > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Public broadsheet state
  const [articles, setArticles] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [jurisdictions, setJurisdictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Active filters
  const [railCategory, setRailCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedJurisdiction, setSelectedJurisdiction] = useState('All Jurisdictions');
  const [selectedDate, setSelectedDate] = useState('');

  // Selected article cache for smooth navigation
  const [activeArticle, setActiveArticle] = useState(null);
  // Preview article when inspecting from AdminPortal
  const [adminPreviewArticle, setAdminPreviewArticle] = useState(null);
  // Admin authentication session (persisted for 15 days; cleared on Logout or 15-day expiry)
  const [adminSession, setAdminSession] = useState(() => getStoredAdminSession());
  // Newly published notice banner (auto-dismissed)
  const [liveUpdateBanner, setLiveUpdateBanner] = useState(null);
  const handleOpenPrivacy = () => {
    setActiveArticle(null);
    navigateTo('/privacy-policy', { view: 'privacy', slug: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const isBookmarked = (slug) => bookmarks.some((b) => b.slug === slug);

  const toggleBookmark = (article) => {
    if (!article?.slug) return;
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.slug === article.slug);
      const next = exists ? prev.filter((b) => b.slug !== article.slug) : [article, ...prev];
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Refs for silent live sync without repeated 304 conditional requests or UI flicker
  const signatureRef = useRef('');
  const knownIdsRef = useRef(new Set());
  const hasLoadedOnceRef = useRef(false);
  const lastStatsSigRef = useRef(null);

  // Sync browser back/forward navigation
  useEffect(() => {
    const handleLocationChange = () => {
      const next = parseRoute();
      setRoute(next);
      if (next.view !== 'article') {
        setActiveArticle(null);
      }
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Clear admin article preview when navigating outside /admin
  useEffect(() => {
    if (route.view !== 'admin') {
      setAdminPreviewArticle(null);
    }
  }, [route.view]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load backend jurisdictions/categories metadata once
  useEffect(() => {
    if (route.view === 'admin') return;
    fetchTopics({ limit: 1 })
      .then((data) => {
        if (Array.isArray(data?.jurisdictions)) {
          setJurisdictions(data.jurisdictions);
        }
      })
      .catch(() => {
        // Non-fatal; dropdown gracefully falls back to All Jurisdictions
      });
  }, [route.view]);

  const RULINGS_PER_PAGE = 100;
  const isServerPaginatedArchive =
    route.view === 'rulings' && (railCategory === 'All' || railCategory === 'Legal News');

  // Load articles when filters or view change
  const loadArticles = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }

      try {
        if (route.view === 'rulings' && !isServerPaginatedArchive) {
          // Client-mapped rail category: fetch all pages in chunks of 500 (no 1000 cap)
          let allArticles = [];
          let offset = 0;
          let total = 0;
          while (true) {
            const chunk = await fetchArticles({
              jurisdiction: selectedJurisdiction,
              search: debouncedSearch,
              status: 'PUBLISHED',
              limit: 500,
              offset,
              bypassCache: Boolean(silent),
            });
            const rows = Array.isArray(chunk?.articles) ? chunk.articles : [];
            total = chunk?.total ?? allArticles.length + rows.length;
            allArticles = allArticles.concat(rows);
            offset += rows.length;
            if (rows.length === 0 || allArticles.length >= total) break;
          }
          signatureRef.current = computeArticlesSignature(allArticles, total);
          knownIdsRef.current = new Set(allArticles.map((a) => a.id));
          hasLoadedOnceRef.current = true;
          setArticles(allArticles);
          setTotalRecords(total);
          if (silent) setError(null);
          return;
        }

        const data = await fetchArticles({
          jurisdiction: selectedJurisdiction,
          articleType: route.view === 'rulings' && railCategory === 'Legal News' ? 'LEGAL_NEWS' : undefined,
          search: debouncedSearch,
          status: 'PUBLISHED',
          limit: route.view === 'rulings' ? RULINGS_PER_PAGE : 80,
          offset: route.view === 'rulings' ? (rulingsPage - 1) * RULINGS_PER_PAGE : 0,
          bypassCache: Boolean(silent),
        });

        if (data.unchanged) {
          return;
        }

        const nextSignature = computeArticlesSignature(data.articles, data.total);

        if (silent && nextSignature === signatureRef.current) {
          return;
        }

        // Detect newly published article during live background sync
        if (silent && hasLoadedOnceRef.current) {
          const newlyAdded = data.articles.find((a) => !knownIdsRef.current.has(a.id));
          if (newlyAdded) {
            setLiveUpdateBanner(newlyAdded);
          }
        }

        signatureRef.current = nextSignature;
        knownIdsRef.current = new Set(data.articles.map((a) => a.id));
        hasLoadedOnceRef.current = true;
        setArticles(data.articles);
        setTotalRecords(data.total);
        if (silent) setError(null);
      } catch (err) {
        if (!silent) {
          setError(
            err.message ||
              'Unable to connect to the Verdicts backend service. Please verify the API server is running.'
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [route.view, rulingsPage, railCategory, isServerPaginatedArchive, selectedJurisdiction, debouncedSearch]
  );

  // Initial & filter-driven load
  useEffect(() => {
    if (route.view === 'home' || route.view === 'rulings') {
      hasLoadedOnceRef.current = false;
      loadArticles({ silent: false });
    }
  }, [route.view, loadArticles]);

  // Lightweight live sync: checks publishing stats and only reloads articles on actual catalog changes
  useEffect(() => {
    if (route.view !== 'home') return;

    const checkForUpdates = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetchPublishingStats({ bypassCache: true });
        const s = res?.stats;
        if (!s) return;
        const sig = `${s.total_articles ?? 0}:${s.published ?? 0}:${s.in_review ?? 0}:${s.verdicts_count ?? 0}:${s.legal_news_count ?? 0}`;
        if (lastStatsSigRef.current === null) {
          lastStatsSigRef.current = sig;
          return;
        }
        if (lastStatsSigRef.current !== sig) {
          lastStatsSigRef.current = sig;
          loadArticles({ silent: true });
        }
      } catch {
        // Ignore silent background check errors
      }
    };

    checkForUpdates();
    const pollId = setInterval(checkForUpdates, 15000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates();
      }
    };

    const unsubscribeSync = subscribeCatalogUpdates(() => {
      lastStatsSigRef.current = null;
      loadArticles({ silent: true });
    });

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(pollId);
      unsubscribeSync();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [route.view, loadArticles]);

  // Auto-dismiss live update notice after 8 seconds
  useEffect(() => {
    if (!liveUpdateBanner) return;
    const timer = setTimeout(() => setLiveUpdateBanner(null), 8000);
    return () => clearTimeout(timer);
  }, [liveUpdateBanner]);

  const navigateTo = (nextPath, nextRoute) => {
    const basePrefix = window.location.pathname.startsWith('/app') ? '/app' : '';
    const targetUrl =
      nextPath === '/' && basePrefix ? basePrefix : `${basePrefix}${nextPath}`;

    if (window.location.pathname !== targetUrl || window.location.hash) {
      window.history.pushState({}, '', targetUrl);
    }
    setRoute(nextRoute);
  };

  const handleOpenArticle = (article) => {
    setActiveArticle(article);
    navigateTo(`/article/${encodeURIComponent(article.slug)}`, {
      view: 'article',
      slug: article.slug,
    });
  };

  const handleGoHome = () => {
    setActiveArticle(null);
    navigateTo('/', { view: 'home', slug: null });
  };

  const handleOpenRulingsArchive = () => {
    setRulingsPage(1);
    navigateTo('/rulings', { view: 'rulings', slug: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setDeskFilter('');
    setRailCategory('All');
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedJurisdiction('All Jurisdictions');
    setSelectedDate('');
    setRulingsPage(1);
  };

  // Keep public filters limited to published records.
  // (Must be declared unconditionally before any early route return to preserve hook order)
  const [deskFilter,setDeskFilter] = useState('');
  const [legalCategories,setLegalCategories] = useState([]);
  const [heroConfig,setHeroConfig] = useState({
    halfLifeHours: 12,
    maxHeroHours: 48,
    layoutMode: 'Editorial Lead + 3-Card Rail',
    showSupremeCourtStrip: true,
  });
  const filteredArticles = useMemo(() => {
    const list = articles;
    return list.filter((art) => {
      const rCat = art.railCategory || mapToRailCategory(art.category);
      const matchesRail =
        railCategory === 'All' ||
        (railCategory === 'Legal News'
          ? art.article_type === 'LEGAL_NEWS' || (art.category || '').toLowerCase() === 'legal news'
          : rCat === railCategory);
      const matchesJur =
        selectedJurisdiction === 'All Jurisdictions' ||
        art.jurisdiction === selectedJurisdiction;
      const q = debouncedSearch.toLowerCase();
      const matchesQ =
        !q ||
        (art.title || '').toLowerCase().includes(q) ||
        (art.case_name || '').toLowerCase().includes(q) ||
        (art.court || '').toLowerCase().includes(q) ||
        (art.citation || '').toLowerCase().includes(q) ||
        (art.summary || '').toLowerCase().includes(q);
      let matchesDate = true;
      if (selectedDate) {
        const rawDate = art.published_at || art.created_at || art.decision_date;
        if (!rawDate) matchesDate = false;
        else {
          try {
            const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(rawDate));
            matchesDate = ymd === selectedDate;
          } catch {
            matchesDate = String(rawDate).slice(0, 10) === selectedDate;
          }
        }
      }
      if (route.view === 'home' && deskFilter) {
        const text = [art.court,art.title,art.category,art.tags].join(' ');
        const match = deskFilter.startsWith('category:') ? art.category === deskFilter.slice(9)
          : deskFilter === 'Supreme Court' ? /supreme court/i.test(text)
          : deskFilter === 'High Courts' ? highCourt(art)
          : deskFilter.startsWith('state:') ? inState(art, deskFilter.slice(6))
          : deskFilter === 'New laws & amendments' ? /amendment|new law|legislation|bill |act of/i.test(text)
          : deskFilter === 'Explainers' ? /explain|guide|understanding/i.test(text)
          : deskFilter === 'Landmark judgments' ? art.is_landmark && art.article_type === 'VERDICT_BRIEF'
          : /rights|liberties/i.test(text);
        if (!match) return false;
      }
      return matchesRail && matchesJur && matchesQ && matchesDate;
    });
  }, [articles, railCategory, selectedJurisdiction, debouncedSearch, selectedDate, deskFilter, route.view]);

  const setConsent = useGoogleAnalytics(route);
  const [enabled, setEnabled] = useState(['en','hi','gu','mr','bn','ta','te','kn','ml','pa','ur','es','fr','de','ar']);
  const [preferred, setPreferred] = useState(() => localStorage.getItem('vd_language') || 'en');
  useEffect(() => {
    publicSiteConfig().then(config => {
      if (Array.isArray(config?.legalCategories)) setLegalCategories(config.legalCategories);
      if (config?.hero && typeof config.hero === 'object') setHeroConfig((prev) => ({ ...prev, ...config.hero }));
      if (Array.isArray(config?.enabledLanguages)) setEnabled([...new Set(['en', ...config.enabledLanguages.filter(code => /^(hi|gu|mr|bn|ta|te|kn|ml|pa|ur|es|fr|de|ar)$/.test(code))])]);
    });
  }, []);
  const language = route.view !== 'admin' && enabled.includes(preferred) ? preferred : 'en';
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = ['ur','ar'].includes(language) ? 'rtl' : 'ltr';
  }, [language]);
  const ui = labels[language] || labels.en;
  const cards = useTranslations(language, {view: 'home'},
    ['home','rulings'].includes(route.view) ? filteredArticles.filter(a => Number.isInteger(a.id)).slice(0,100) : [], null);
  const sourceArticles = filteredArticles.map(cards.localize);
  // /admin route (persists session for 15 days across reloads until Logout or expiry)
  if (route.view === 'admin') {
    const exitAdminToHome = () => {
      window.location.assign('https://verdicts.in/');
    };

    if (!adminSession) {
      return (
        <AdminLoginGate
          onSuccess={(session) => setAdminSession(session)}
          onBackToSite={exitAdminToHome}
        />
      );
    }

    if (adminPreviewArticle) {
      return (
        <div className="min-h-screen bg-[#F8F9FA] text-[#111827] py-8 px-4 sm:px-6 lg:px-8">
          <Suspense fallback={<BroadsheetSkeleton />}>
            <ArticleDetail
              slug={adminPreviewArticle.slug}
              initialArticle={adminPreviewArticle}
              onBack={() => setAdminPreviewArticle(null)}
            />
          </Suspense>
        </div>
      );
    }

    return (
      <Suspense fallback={<div className="min-h-screen bg-[#FBF8F1] flex items-center justify-center"><BrandLoader label="Loading Verdicts Admin…" /></div>}>
        <AdminPortal
          adminSession={adminSession}
          onLockAdmin={() => {
            logoutAdmin();
            setAdminSession(null);
          }}
          onAuthExpired={() => {
            logoutAdmin();
            setAdminSession(null);
          }}
          onExitToUserPortal={exitAdminToHome}
          onSelectArticle={(art) => setAdminPreviewArticle(art)}
        />
      </Suspense>
    );
  }

  const isFilteredView = Boolean(deskFilter) ||
    railCategory !== 'All' ||
    Boolean(debouncedSearch) ||
    selectedJurisdiction !== 'All Jurisdictions';
  const HOME_RULINGS_LIMIT = 6;
  const visibleArticles = !isFilteredView
    ? sourceArticles.slice(0, HOME_RULINGS_LIMIT)
    : sourceArticles;

  const archiveTotalCount = isServerPaginatedArchive
    ? (articles.length > 0 ? totalRecords : sourceArticles.length)
    : sourceArticles.length;
  const totalArchivePages = Math.max(1, Math.ceil(archiveTotalCount / RULINGS_PER_PAGE));
  const safeRulingsPage = Math.min(rulingsPage, totalArchivePages);
  const archiveStart = (safeRulingsPage - 1) * RULINGS_PER_PAGE;
  const archiveArticles = isServerPaginatedArchive
    ? sourceArticles
    : sourceArticles.slice(archiveStart, archiveStart + RULINGS_PER_PAGE);

  const getArchivePageNumbers = () => {
    if (totalArchivePages <= 7) {
      return Array.from({ length: totalArchivePages }, (_, i) => i + 1);
    }
    const pages = new Set([1, totalArchivePages, safeRulingsPage - 1, safeRulingsPage, safeRulingsPage + 1]);
    return Array.from(pages)
      .filter((p) => p >= 1 && p <= totalArchivePages)
      .sort((a, b) => a - b);
  };

  const changeRulingsPage = (nextPage) => {
    const clamped = Math.max(1, Math.min(nextPage, totalArchivePages));
    setRulingsPage(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const leadArticle = useMemo(() => {
    if (!sourceArticles.length) return null;
    const halfLife = Math.max(1, Number(heroConfig.halfLifeHours) || 12);
    const maxHours = Math.max(1, Number(heroConfig.maxHeroHours) || 48);
    const nowMs = Date.now();
    const withAge = sourceArticles.map((art) => {
      const ts = Date.parse(art.published_at || art.created_at || '') || nowMs;
      const ageHours = Math.max(0, (nowMs - ts) / 3600000);
      return { art, ageHours };
    });
    const fresh = withAge.filter((item) => item.ageHours <= maxHours);
    const pool = fresh.length ? fresh : withAge;
    let best = pool[0].art;
    let bestScore = -1;
    for (const { art, ageHours } of pool) {
      const score = ((art.is_landmark ? 3 : 0) + (art.likes_count || 0) + 1) * Math.pow(0.5, ageHours / halfLife);
      if (score > bestScore) {
        bestScore = score;
        best = art;
      }
    }
    return best;
  }, [sourceArticles, heroConfig.halfLifeHours, heroConfig.maxHeroHours]);
  const featuredArticle =
    sourceArticles.find((a) => a.is_landmark && a.slug !== leadArticle?.slug) ||
    sourceArticles.find((a) => a.is_landmark) ||
    [...sourceArticles].sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0))[0] ||
    sourceArticles[0] ||
    null;

  return (
    <AdsProvider>
    <div className="relative min-h-screen text-[var(--text-primary)] flex flex-col overflow-x-hidden">
      {language !== 'en' && cards.message && ['home','rulings'].includes(route.view) &&
        <p role="status" className="text-center text-sm p-2">
          {cards.message === 'waiting' ? 'Translating headlines...' : 'Some headlines are in English. Open an article to request translation.'}
        </p>}
      {/* Floating Shrinking Navbar */}
      <Navbar
        ui={ui}
        theme={theme}
        onToggleTheme={toggleTheme}
        language={language}
        enabledLanguages={enabled}
        onLanguageChange={(code) => {
          prepareTranslation(code);
          setPreferred(code);
          localStorage.setItem('vd_language', code);
        }}
        legalCategories={legalCategories}
        selectedLegalCategory={deskFilter.startsWith('category:') ? deskFilter.slice(9) : ''}
        onLegalCategoryChange={(cat) => {
          setDeskFilter(cat ? 'category:' + cat : '');
          setRulingsPage(1);
          if (route.view !== 'home') handleGoHome();
        }}
        selectedJurisdiction={selectedJurisdiction}
        onJurisdictionChange={(jur) => {
          setSelectedJurisdiction(jur);
          if (route.view !== 'home') handleGoHome();
        }}
        jurisdictions={jurisdictions}
        bookmarkCount={bookmarks.length}
        onOpenBookmarks={() => setBookmarksOpen(true)}
        totalCount={totalRecords || sourceArticles.length}
        activeCategory={railCategory}
        onSelectCategory={(cat) => {
          setRailCategory(cat);
          setRulingsPage(1);
          if (route.view === 'article') handleGoHome();
          if (route.view === 'home') {
            setTimeout(() => {
              document.getElementById('verdicts-section')?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }
        }}
        activeDesk={deskFilter}
        onSelectDesk={(d) => {
          setDeskFilter(d);
          setRulingsPage(1);
          if (route.view === 'article') handleGoHome();
          if (route.view === 'home') {
            setTimeout(() => {
              document.getElementById('verdicts-section')?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }
        }}
        isLegalNewsActive={railCategory === 'Legal News'}
        onSelectLegalNews={() => {
          const next = railCategory === 'Legal News' ? 'All' : 'Legal News';
          setRailCategory(next);
          setRulingsPage(1);
          if (route.view === 'article') handleGoHome();
          if (route.view === 'home') {
            setTimeout(() => {
              document.getElementById('verdicts-section')?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }
        }}
        onGoHome={() => {
          handleResetFilters();
          handleGoHome();
        }}
        reader={reader}
        onOpenLogin={() => setReaderLoginOpen(true)}
        onLogoutReader={handleReaderLogout}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setRulingsPage(1);
        }}
        selectedDate={selectedDate}
        onDateChange={(d) => {
          setSelectedDate(d);
          setRulingsPage(1);
        }}
      />
      <ReaderLoginModal open={readerLoginOpen} onClose={() => setReaderLoginOpen(false)} onSuccess={handleReaderLogin} />

      <AdBanner slot="header" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {route.view === 'privacy' ? (
          <PrivacyPolicyPage onBack={handleGoHome} />
        ) : route.view === 'request-source' ? (
          <RequestSourcePage onBack={handleGoHome} />
        ) : route.view === 'trust' ? (
          <TrustPage pageKey={route.slug} onBack={handleGoHome} />
        ) : route.view === 'article' ? (
          <Suspense fallback={<BroadsheetSkeleton />}>
            <ArticleDetail
              slug={route.slug}
              language={language} initialArticle={activeArticle}
              onBack={handleGoHome}
              isBookmarked={isBookmarked(route.slug)}
              onToggleBookmark={toggleBookmark}
            />
          </Suspense>
        ) : route.view === 'rulings' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--divider)] pb-4">
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={handleGoHome}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-brass)] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Home</span>
                </button>
                <h1 className="font-editorial text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {railCategory === 'Legal News' ? 'All Legal News' : 'All Court Rulings'}
                </h1>
              </div>

              <span className="text-xs sm:text-sm text-[var(--text-muted)]">
                Showing {archiveTotalCount === 0 ? 0 : archiveStart + 1}–{Math.min(archiveStart + archiveArticles.length, archiveTotalCount)} of {archiveTotalCount} rulings · Page {safeRulingsPage} of {totalArchivePages}
              </span>
            </div>

            <CategoryRail
              activeCategory={railCategory}
              onSelectCategory={(cat) => {
                setRailCategory(cat);
                setRulingsPage(1);
              }}
              activeDesk={deskFilter}
              onSelectDesk={(d) => {
                setDeskFilter(d);
                setRulingsPage(1);
              }}
            />

            {loading && articles.length === 0 ? (
              <BroadsheetSkeleton />
            ) : archiveArticles.length === 0 ? (
              <BroadsheetEmptyState onResetFilters={handleResetFilters} />
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {archiveArticles.map((art, idx) => (
                    <VerdictCard
                      key={art.id || art.slug}
                      article={art}
                      index={idx % 12}
                      isFeatured={safeRulingsPage === 1 && idx === 0}
                      isBookmarked={isBookmarked(art.slug)}
                      onToggleBookmark={toggleBookmark}
                      onOpenArticle={handleOpenArticle}
                      onOpenComments={(a) => {
                        handleOpenArticle(a);
                        setTimeout(() => {
                          document.getElementById('comments-section')?.scrollIntoView({ behavior: 'smooth' });
                        }, 220);
                      }}
                    />
                  ))}
                </div>

                {totalArchivePages > 1 && (
                  <nav aria-label="Rulings Pagination" className="pt-6 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => changeRulingsPage(safeRulingsPage - 1)}
                      disabled={safeRulingsPage <= 1}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-full spatial-pill text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Prev</span>
                    </button>

                    {getArchivePageNumbers().map((pageNum, idx, arr) => {
                      const prevNum = arr[idx - 1];
                      const showEllipsis = prevNum && pageNum - prevNum > 1;
                      return (
                        <React.Fragment key={pageNum}>
                          {showEllipsis && <span className="px-1.5 text-xs text-[var(--text-muted)]">…</span>}
                          <button
                            type="button"
                            onClick={() => changeRulingsPage(pageNum)}
                            className={`w-9 h-9 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                              pageNum === safeRulingsPage
                                ? 'bg-[var(--accent-brass)] text-[#0E1730]'
                                : 'spatial-pill text-[var(--text-primary)] hover:border-[var(--accent-brass)]'
                            }`}
                          >
                            {pageNum}
                          </button>
                        </React.Fragment>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => changeRulingsPage(safeRulingsPage + 1)}
                      disabled={safeRulingsPage >= totalArchivePages}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-full spatial-pill text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {leadArticle && <Hero
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              leadArticle={leadArticle}
              onInspectLead={handleOpenArticle}
              layoutMode={heroConfig.layoutMode}
            />}

            <CategoryRail
              activeCategory={railCategory}
              onSelectCategory={(cat) => {
                setRailCategory(cat);
                setRulingsPage(1);
              }}
              activeDesk={deskFilter}
              onSelectDesk={(d) => {
                setDeskFilter(d);
                setRulingsPage(1);
              }}
            />

            {loading && articles.length === 0 ? (
              <BroadsheetSkeleton />
            ) : visibleArticles.length === 0 ? (
              <BroadsheetEmptyState onResetFilters={handleResetFilters} />
            ) : (
              <>
                <section id="verdicts-section" aria-label="Latest Verdicts" className="space-y-6">
                  <div className="flex items-baseline justify-between border-b border-[var(--divider)] pb-3">
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                      {railCategory === 'Legal News' ? ui[2] : ui[4]}
                    </h2>
                    <span className="text-xs text-[var(--text-muted)]">
                      Showing {visibleArticles.length} of {!isFilteredView && totalRecords > 0 ? totalRecords : sourceArticles.length} rulings
                    </span>
                  </div>

                  {/* Responsive 1 -> 2 -> 3 column grid across 360px / 768px / 1280px+ */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {visibleArticles.map((art, idx) => (
                      <VerdictCard
                        key={art.id || art.slug}
                        article={art}
                        index={idx}
                        isFeatured={idx === 0}
                        isBookmarked={isBookmarked(art.slug)}
                        onToggleBookmark={toggleBookmark}
                        onOpenArticle={handleOpenArticle}
                        onOpenComments={(a) => {
                          handleOpenArticle(a);
                          setTimeout(() => {
                            document.getElementById('comments-section')?.scrollIntoView({ behavior: 'smooth' });
                          }, 220);
                        }}
                      />
                    ))}
                  </div>

                  {!isFilteredView && (totalRecords > HOME_RULINGS_LIMIT || sourceArticles.length > HOME_RULINGS_LIMIT) && (
                    <div className="pt-4 flex justify-center">
                      <button
                        type="button"
                        onClick={handleOpenRulingsArchive}
                        className="px-7 py-3 rounded-full spatial-glass text-[var(--text-primary)] text-sm font-semibold hover:border-[var(--accent-brass)] transition-all cursor-pointer"
                      >
                        {ui[5]} ({totalRecords > 0 ? totalRecords : sourceArticles.length})
                      </button>
                    </div>
                  )}
                </section>

                <FeaturedVerdict
                  article={featuredArticle}
                  onOpenArticle={handleOpenArticle}
                />

                <VerdictsSections
                  articles={sourceArticles}
                  showSupremeCourtStrip={heroConfig.showSupremeCourtStrip !== false}
                  onOpenArticle={handleOpenArticle}
                  onSelectCategory={(cat) => {
                    setRailCategory(cat);
                    setRulingsPage(1);
                    document.getElementById('verdicts-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  onQuickSearch={(q) => {
                    setSearchQuery(q);
                    setDebouncedSearch(q);
                    setDeskFilter('');
    setRailCategory('All');
                    handleOpenRulingsArchive();
                  }}
                />

                <Timeline
                  articles={sourceArticles}
                  onOpenArticle={handleOpenArticle}
                />
              </>
            )}
          </div>
        )}
      </main>


      <AdBanner slot="footer" />
      <Footer
        theme={theme}
        onSelectCategory={(cat) => {
          setRailCategory(cat);
          setSelectedJurisdiction('All Jurisdictions');
          handleOpenRulingsArchive();
        }}
        onOpenAll={handleOpenRulingsArchive}
        onOpenPrivacy={handleOpenPrivacy}
        onNavigatePage={(p) => {
          setActiveArticle(null);
          const trustMatch = p.match(/^\/(editorial-policy|corrections|terms|disclaimer|grievance|credits)$/);
          if (p === '/request-source') {
            navigateTo('/request-source', { view: 'request-source', slug: null });
          } else if (trustMatch) {
            navigateTo(p, { view: 'trust', slug: trustMatch[1] });
          } else {
            navigateTo(p, { view: 'home', slug: null });
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenCookieSettings={() => setCookieBannerOpen(true)}
        onGoHome={() => {
          handleResetFilters();
          handleGoHome();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <CookieConsentBanner
        open={cookieBannerOpen}
        onAcceptAll={() => {
          setConsent(true);
          try { localStorage.setItem('vd_cookie_consent', 'all'); } catch {}
          setCookieBannerOpen(false);
        }}
        onNecessaryOnly={() => {
          setConsent(false);
          try { localStorage.setItem('vd_cookie_consent', 'necessary'); } catch {}
          setCookieBannerOpen(false);
        }}
      />

      {bookmarksOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs" onClick={() => setBookmarksOpen(false)}>
          <div className="w-full max-w-md spatial-glass h-full flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-[var(--divider)] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Bookmark className="w-5 h-5 text-[var(--accent)]" />
                <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)]">
                  Saved Rulings ({bookmarks.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBookmarksOpen(false)}
                className="p-1.5 rounded-full hover:bg-[var(--accent-soft)] text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {bookmarks.length === 0 ? (
                <div className="text-center py-14 px-4 spatial-card rounded-2xl">
                  <Bookmark className="w-8 h-8 text-[var(--accent)]/50 mx-auto mb-3" />
                  <p className="font-editorial text-lg font-semibold text-[var(--text-primary)] mb-1">
                    No saved rulings yet
                  </p>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Tap the bookmark icon on any ruling to save it for later reading.
                  </p>
                </div>
              ) : (
                bookmarks.map((item) => (
                  <div
                    key={item.slug}
                    onClick={() => {
                      setBookmarksOpen(false);
                      handleOpenArticle(item);
                    }}
                    className="spatial-card rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-editorial text-sm font-bold text-[var(--text-primary)] line-clamp-2">
                        {item.title}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-1 truncate">
                        {categoryLine(item)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBookmark(item);
                      }}
                      className="p-1.5 rounded-full text-rose-500 hover:bg-rose-500/15 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          title="Back to top"
          className="fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full spatial-glass-elevated border border-[var(--accent-brass)]/45 text-[var(--accent-brass)] flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
    </AdsProvider>
  );
}
