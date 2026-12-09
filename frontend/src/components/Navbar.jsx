import React, { useEffect, useState } from 'react';
import { Scale, Sun, Moon, Bookmark, Menu, X, Globe2, Newspaper } from 'lucide-react';
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from 'framer-motion';
import { RAIL_CATEGORIES } from '../data/sampleVerdicts';

export default function Navbar({
  theme = 'dark',
  onToggleTheme,
  selectedJurisdiction = 'All Jurisdictions',
  onJurisdictionChange,
  jurisdictions = [],
  bookmarkCount = 0,
  onOpenBookmarks,
  onGoHome,
  totalCount = 0,
  isLegalNewsActive = false,
  onSelectLegalNews,
  activeCategory = 'All',
  onSelectCategory,
  reader = null,
  onOpenLogin,
  onLogoutReader,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setScrolled(latest > 28);
  });

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpen]);

  const jurisdictionOptions = [
    'All Jurisdictions',
    ...jurisdictions.filter((j) => j && j !== 'All Jurisdictions'),
  ];

  return (
    <>
      <header className="sticky top-3 z-40 px-3 sm:px-6 lg:px-8 pt-1 pointer-events-none">
        <div
          className={`pointer-events-auto mx-auto spatial-glass rounded-full transition-all duration-300 flex items-center justify-between gap-3 ${
            scrolled
              ? 'max-w-4xl px-4 sm:px-5 h-13 shadow-2xl'
              : 'max-w-7xl px-5 sm:px-7 h-16'
          }`}
        >
          {/* Brand */}
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
          >
            <span
              className={`rounded-full bg-[var(--accent-brass)]/15 border border-[var(--accent-brass)]/40 text-[var(--accent-brass)] flex items-center justify-center transition-all ${
                scrolled ? 'w-8 h-8' : 'w-9 h-9'
              }`}
            >
              <Scale className="w-4 h-4" />
            </span>
            <div>
              <span className="font-editorial text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] block leading-none">
                Verdict Desk
              </span>
              {!scrolled && (
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)] hidden sm:block mt-0.5">
                  Plain-English Rulings{totalCount > 0 ? ` · ${totalCount}` : ''}
                </span>
              )}
            </div>
          </button>

          {/* Desktop Controls */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-2.5">
            {onSelectLegalNews && (
              <button
                type="button"
                onClick={onSelectLegalNews}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  isLegalNewsActive
                    ? 'bg-[var(--accent-brass)] text-[#0E1730] font-semibold'
                    : 'spatial-pill text-[var(--text-primary)] hover:border-[var(--accent-brass)]'
                }`}
              >
                <Newspaper className={`w-3.5 h-3.5 ${isLegalNewsActive ? 'text-[#0E1730]' : 'text-[var(--accent-brass)]'}`} />
                <span>Legal News</span>
              </button>
            )}
            {onJurisdictionChange && (
              <div className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-full spatial-pill text-xs">
                <Globe2 className="w-3.5 h-3.5 text-[var(--accent-brass)] shrink-0" />
                <select
                  aria-label="Filter by jurisdiction"
                  value={selectedJurisdiction}
                  onChange={(e) => onJurisdictionChange(e.target.value)}
                  className="bg-transparent text-[var(--text-primary)] font-medium focus:outline-none cursor-pointer max-w-[155px] truncate"
                >
                  {jurisdictionOptions.map((j) => (
                    <option key={j} value={j} className="bg-[#0E1730] text-[#F3EFE6]">
                      {j}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onOpenBookmarks && (
              <button
                type="button"
                onClick={onOpenBookmarks}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full spatial-pill text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-brass)] transition-colors cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[var(--accent-brass)]" />
                <span>Saved</span>
                {bookmarkCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-brass)] text-[#0E1730] text-[10px] font-bold leading-none">
                    {bookmarkCount}
                  </span>
                )}
              </button>
            )}

            {reader ? (
              <button type="button" onClick={onLogoutReader} title={reader.email} className="px-3.5 py-2 rounded-full spatial-pill text-xs font-semibold text-[var(--accent-brass)] cursor-pointer">{reader.name || reader.email.split('@')[0]}</button>
            ) : onOpenLogin && (
              <button type="button" onClick={onOpenLogin} className="px-4 py-2 rounded-full bg-[var(--accent-brass)] text-[#0E1730] text-xs font-semibold hover:brightness-105 transition cursor-pointer">Sign in</button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-9 h-9 rounded-full spatial-pill flex items-center justify-center text-[var(--accent-brass)] hover:scale-105 transition-transform cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </nav>

          {/* Mobile Controls -> triggers Glass Bottom Sheet */}
          <div className="flex md:hidden items-center gap-2">
            {reader ? (
              <button type="button" onClick={onLogoutReader} aria-label="Sign out" className="px-3 py-2 rounded-full spatial-pill text-xs font-semibold text-[var(--accent-brass)]">{reader.name || reader.email.split('@')[0]}</button>
            ) : onOpenLogin && (
              <button type="button" onClick={() => { setSheetOpen(false); onOpenLogin(); }} className="px-3.5 py-2 rounded-full bg-[var(--accent-brass)] text-[#0E1730] text-xs font-semibold">Sign in</button>
            )}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-9 h-9 rounded-full spatial-pill flex items-center justify-center text-[var(--accent-brass)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Open courtroom menu"
              className="w-9 h-9 rounded-full spatial-pill flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Glass Bottom Sheet Menu (<768px) */}
      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSheetOpen(false)}
            className="fixed inset-0 z-50 md:hidden bg-black/55 backdrop-blur-xs flex items-end"
            role="dialog"
            aria-modal="true"
            aria-label="Verdict Desk Menu"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full spatial-glass-elevated rounded-t-[28px] p-6 pb-8 space-y-5"
            >
              <div className="w-10 h-1 rounded-full bg-[var(--divider)] mx-auto" />
              <div className="flex items-center justify-between">
                <span className="font-editorial text-xl font-semibold text-[var(--text-primary)]">
                  Courtroom Controls
                </span>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close menu"
                  className="w-8 h-8 rounded-full spatial-pill flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {onJurisdictionChange && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Jurisdiction
                  </label>
                  <select
                    value={selectedJurisdiction}
                    onChange={(e) => {
                      onJurisdictionChange(e.target.value);
                      setSheetOpen(false);
                    }}
                    style={{ background: 'var(--input-bg)' }}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[var(--pill-border)] text-sm text-[var(--text-primary)]"
                  >
                    {jurisdictionOptions.map((j) => (
                      <option key={j} value={j} className="bg-[#0E1730] text-[#F3EFE6]">
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {onSelectLegalNews && (
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    onSelectLegalNews();
                  }}
                  className={`w-full px-4 py-3 rounded-2xl flex items-center justify-between text-sm font-semibold cursor-pointer ${
                    isLegalNewsActive
                      ? 'bg-[var(--accent-brass)] text-[#0E1730]'
                      : 'spatial-pill text-[var(--text-primary)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Newspaper className={`w-4 h-4 ${isLegalNewsActive ? 'text-[#0E1730]' : 'text-[var(--accent-brass)]'}`} />
                    Legal News
                  </span>
                </button>
              )}

              {onSelectCategory && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Categories
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {RAIL_CATEGORIES.map((cat) => {
                      const active = activeCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat);
                            setSheetOpen(false);
                          }}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--accent-brass)] text-[#0E1730]'
                              : 'spatial-pill text-[var(--text-primary)]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {onOpenBookmarks && (
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    onOpenBookmarks();
                  }}
                  className="w-full px-4 py-3 rounded-2xl spatial-pill flex items-center justify-between text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-[var(--accent-brass)]" />
                    Saved Rulings
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--accent-brass)] text-[#0E1730] text-xs font-bold">
                    {bookmarkCount}
                  </span>
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
