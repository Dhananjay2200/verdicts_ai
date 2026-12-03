import React, { useEffect, useRef, useState } from 'react';
import {
  Scale,
  Search,
  X,
  Menu,
  Globe2,
  Layers,
  ChevronDown,
  Sun,
  Moon,
  Bookmark,
} from 'lucide-react';
import { getShortCategoryLabel, getCategoryStyle } from '../utils/categories';

export const TOPIC_TABS = [
  { id: 'all', label: 'All Rulings' },
  { id: 'supreme-court', label: 'Supreme Court', articleType: 'VERDICT_BRIEF' },
  { id: 'legal-wire', label: 'Legal News', articleType: 'LEGAL_NEWS' },
  { id: 'constitutional', label: 'Constitutional Law', category: 'Constitutional & Democratic Law' },
  { id: 'tech-law', label: 'Tech & AI Law', category: 'Tech, AI & Digital Privacy' },
  { id: 'antitrust', label: 'Antitrust', category: 'Antitrust, Monopolies & Competition' },
  { id: 'human-rights', label: 'Human Rights', category: 'Human Rights & Civil Liberties' },
  { id: 'climate', label: 'Climate & Environment', category: 'Environmental & Climate Justice' },
  { id: 'corporate', label: 'Corporate & Finance', category: 'Corporate, Securities & Financial Regulation' },
  { id: 'criminal', label: 'Criminal Justice', category: 'Criminal Justice & Due Process' },
  { id: 'ip-law', label: 'IP & Patents', category: 'Intellectual Property & Patent Law' },
  { id: 'international', label: 'International Law', category: 'International Sovereignty & Arbitration' },
  { id: 'labor', label: 'Labor Rights', category: 'Labor & Employment Rights' },
  { id: 'healthcare', label: 'Health & Bioethics', category: 'Healthcare & Bioethics' },
  { id: 'media-law', label: 'Free Speech & Media', category: 'Free Speech, Defamation & Media Law' },
];

export default function Masthead({
  activeTabId,
  onSelectTab,
  searchQuery,
  onSearchChange,
  selectedJurisdiction,
  onJurisdictionChange,
  jurisdictions = [],
  totalCount = 0,
  onGoHome,
  theme = 'light',
  onToggleTheme,
  bookmarkCount = 0,
  onOpenBookmarks,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [jurDropdownOpen, setJurDropdownOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const jurRef = useRef(null);
  const catRef = useRef(null);

  useEffect(() => {
    if (!jurDropdownOpen && !catDropdownOpen) return;
    const handleOutside = (e) => {
      if (jurRef.current && !jurRef.current.contains(e.target)) setJurDropdownOpen(false);
      if (catRef.current && !catRef.current.contains(e.target)) setCatDropdownOpen(false);
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setJurDropdownOpen(false);
        setCatDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [jurDropdownOpen, catDropdownOpen]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [sidebarOpen]);

  const handleTabClick = (tab) => {
    onSelectTab(tab);
    setCatDropdownOpen(false);
    setSidebarOpen(false);
  };

  const jurisdictionOptions = [
    'All Jurisdictions',
    ...jurisdictions.filter((j) => j && j !== 'All Jurisdictions'),
  ];

  const activeTabObj = TOPIC_TABS.find((t) => t.id === activeTabId) || TOPIC_TABS[0];

  return (
    <>
      <header className="sticky top-3 z-40 px-3 sm:px-6 lg:px-8 pt-2">
        <div className="max-w-7xl mx-auto spatial-glass rounded-3xl px-4 sm:px-6 py-3 lg:py-0 lg:h-18 flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4">
          {/* Brand + Mobile Controls */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onGoHome}
              className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0 min-w-0"
            >
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#6A3483] to-[#4A2160] text-[#F2B84B] flex items-center justify-center shadow-md shadow-[#26102F]/25 group-hover:scale-105 transition-transform shrink-0">
                <Scale className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] block leading-none">
                  Verdicts AI
                </span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-secondary)] font-semibold hidden sm:block mt-0.5">
                  Rulings &amp; Precedents{totalCount > 0 ? ` · ${totalCount}` : ''}
                </span>
              </div>
            </button>

            <div className="flex items-center gap-2 lg:hidden shrink-0">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full spatial-pill text-[var(--text-primary)] cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4 text-[#F2B84B]" /> : <Moon className="w-4 h-4 text-[#6A3483]" />}
                </button>
              )}

              {onOpenBookmarks && (
                <button
                  type="button"
                  onClick={onOpenBookmarks}
                  aria-label="Saved rulings"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full spatial-pill text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <Bookmark className="w-4 h-4 text-[var(--accent)]" />
                  {bookmarkCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#6A3483] text-white leading-none">
                      {bookmarkCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={sidebarOpen}
                className="inline-flex items-center justify-center w-10 h-10 rounded-2xl spatial-pill text-[var(--text-primary)] cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Search Input */}
          <div className="w-full lg:flex-1 lg:max-w-md">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search case names, courts, citations…"
                aria-label="Search rulings"
                style={{ background: 'var(--input-bg)' }}
                className="w-full pl-10 pr-9 py-2 rounded-full border border-[var(--pill-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#6A3483] focus:ring-2 focus:ring-[#6A3483]/20 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Desktop Jurisdictions Dropdown + Categories Dropdown + Saved + Theme Toggle */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <div className="relative" ref={jurRef}>
              <button
                type="button"
                onClick={() => {
                  setJurDropdownOpen((v) => !v);
                  setCatDropdownOpen(false);
                }}
                aria-expanded={jurDropdownOpen}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                  selectedJurisdiction && selectedJurisdiction !== 'All Jurisdictions'
                    ? 'bg-[#6A3483] text-white border-[#6A3483]'
                    : 'spatial-pill text-[var(--text-primary)] hover:border-[#6A3483]'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span className="max-w-[130px] truncate">
                  {selectedJurisdiction && selectedJurisdiction !== 'All Jurisdictions'
                    ? selectedJurisdiction
                    : 'Jurisdictions'}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${jurDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {jurDropdownOpen && (
                <div className="absolute right-0 mt-3 w-64 rounded-3xl spatial-glass py-2 z-50 max-h-96 overflow-y-auto">
                  {jurisdictionOptions.map((jur) => {
                    const selected = selectedJurisdiction === jur;
                    return (
                      <button
                        key={jur}
                        type="button"
                        onClick={() => {
                          onJurisdictionChange(jur);
                          setJurDropdownOpen(false);
                        }}
                        className={`w-full px-4 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#6A3483] text-white font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {jur}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="relative" ref={catRef}>
              <button
                type="button"
                onClick={() => {
                  setCatDropdownOpen((v) => !v);
                  setJurDropdownOpen(false);
                }}
                aria-expanded={catDropdownOpen}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                  activeTabId !== 'all'
                    ? 'bg-[#6A3483] text-white border-[#6A3483]'
                    : 'spatial-pill text-[var(--text-primary)] hover:border-[#6A3483]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{activeTabId !== 'all' ? activeTabObj.label : 'Categories'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${catDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {catDropdownOpen && (
                <div className="absolute right-0 mt-3 w-64 rounded-3xl spatial-glass py-2 z-50 max-h-96 overflow-y-auto">
                  {TOPIC_TABS.map((tab) => {
                    const selected = activeTabId === tab.id;
                    const catStyle = tab.category ? getCategoryStyle(tab.category) : null;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleTabClick(tab)}
                        className={`w-full px-4 py-2 text-left text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer ${
                          selected
                            ? 'bg-[#6A3483] text-white font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {catStyle && (
                          <span className={`w-2 h-2 rounded-full shrink-0 ${selected ? 'bg-white' : catStyle.dot}`} />
                        )}
                        <span>{tab.category ? getShortCategoryLabel(tab.category) : tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {onOpenBookmarks && (
              <button
                type="button"
                onClick={onOpenBookmarks}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full spatial-pill text-xs font-semibold text-[var(--text-primary)] hover:border-[#6A3483] transition-colors shrink-0 cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Saved</span>
                {bookmarkCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#6A3483] text-white leading-none">
                    {bookmarkCount}
                  </span>
                )}
              </button>
            )}

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full spatial-pill text-[var(--text-primary)] hover:border-[#F2B84B] transition-colors shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-[#F2B84B]" /> : <Moon className="w-4 h-4 text-[#6A3483]" />}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex justify-end bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-80 max-w-[85vw] h-full spatial-glass flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--divider)] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Scale className="w-5 h-5 text-[var(--accent)]" />
                <span className="font-editorial text-lg font-bold text-[var(--text-primary)]">
                  Explore Rulings
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="w-8 h-8 rounded-full spatial-pill text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pt-4 pb-2">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] block mb-1.5">
                Jurisdiction
              </label>
              <select
                value={selectedJurisdiction}
                onChange={(e) => {
                  onJurisdictionChange(e.target.value);
                  setSidebarOpen(false);
                }}
                style={{ background: 'var(--input-bg)' }}
                className="w-full px-3 py-2 rounded-xl border border-[var(--pill-border)] text-xs text-[var(--text-primary)]"
              >
                {jurisdictionOptions.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-6 pt-2 space-y-1.5">
              {TOPIC_TABS.map((tab) => {
                const selected = activeTabId === tab.id;
                const catStyle = tab.category ? getCategoryStyle(tab.category) : null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleTabClick(tab)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold flex items-center gap-2 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#6A3483] text-white border-[#6A3483]'
                        : 'spatial-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {catStyle && (
                      <span className={`w-2 h-2 rounded-full shrink-0 ${selected ? 'bg-white' : catStyle.dot}`} />
                    )}
                    <span>{tab.category ? getShortCategoryLabel(tab.category) : tab.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
