import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sun, Moon, Bookmark, Menu, X, Globe2, Layers, Languages, Newspaper, Search, User, ChevronDown, LogOut } from 'lucide-react';
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from 'framer-motion';
import { RAIL_CATEGORIES } from '../data/sampleVerdicts';

import { labels } from '../legalLabels';

function ThemedHeaderDropdown({ label, icon: Icon, value, options, onChange, maxWidth = 'max-w-[175px]', fullWidth = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) || options[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 rounded-[8px] spatial-pill text-[var(--text-primary)] font-medium cursor-pointer ${
          fullWidth ? 'w-full min-h-[44px] justify-between px-3.5 py-2.5 text-sm' : `px-3 min-h-[40px] text-xs ${maxWidth}`
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {Icon && <Icon className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />}
          <span className="truncate">{current?.label || ''}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label={label}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className={`absolute top-[calc(100%+6px)] z-50 max-h-[55vh] overflow-y-auto overscroll-contain rounded-[10px] border border-[var(--pill-border)] p-1.5 shadow-xl vd-card ${
              fullWidth ? 'left-0 right-0 w-full' : 'right-0 w-[min(90vw,280px)]'
            }`}
          >
            <div className="flex flex-col gap-0.5">
              {options.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange?.(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C9A227] text-[#14213D] font-semibold'
                        : 'text-[var(--text-primary)] hover:bg-[#C9A227]/15'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Navbar({
  ui = labels.en,
  theme = 'light',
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
  searchQuery = '',
  onSearchChange,
  selectedDate = '',
  onDateChange,
  language = 'en',
  enabledLanguages = ['en'],
  onLanguageChange,
  legalCategories = [],
  selectedLegalCategory = '',
  onLegalCategoryChange,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [jurisdictionOpen, setJurisdictionOpen] = useState(false);
  const [mobileJurisdictionOpen, setMobileJurisdictionOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const mobileSearchRef = useRef(null);
  const jurisdictionRef = useRef(null);
  const desktopProfileRef = useRef(null);
  const mobileProfileRef = useRef(null);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setScrolled(latest > 28);
  });

  useEffect(() => {
    if (!reader) setProfileMenuOpen(false);
  }, [reader]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDown = (e) => {
      const inDesktop = desktopProfileRef.current && desktopProfileRef.current.contains(e.target);
      const inMobile = mobileProfileRef.current && mobileProfileRef.current.contains(e.target);
      if (!inDesktop && !inMobile) setProfileMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen]);

  useEffect(() => {
    if (!jurisdictionOpen) return;
    const onDown = (e) => {
      if (jurisdictionRef.current && !jurisdictionRef.current.contains(e.target)) {
        setJurisdictionOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setJurisdictionOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [jurisdictionOpen]);

  useEffect(() => {
    if (!sheetOpen) {
      setMobileJurisdictionOpen(false);
      return;
    }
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

  const isDark = theme === 'dark';

  return (
    <>
      <header className="sticky top-2.5 z-40 px-3 sm:px-6 lg:px-8 pt-1 pointer-events-none">
        <div
          className={`pointer-events-auto mx-auto vd-navbar-glass rounded-[8px] transition-all duration-300 flex items-center justify-between gap-3 ${
            scrolled
              ? 'max-w-5xl px-4 sm:px-5 h-13'
              : 'max-w-7xl px-4 sm:px-6 h-16'
          }`}
        >
          {/* Brand Logo (never stretched, recoloured, or shadowed) */}
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-3 text-left cursor-pointer shrink-0 min-h-[44px]"
            aria-label="Verdicts Home"
          >
            <img
              src={isDark ? '/brand/logo-dark-transparent.svg' : '/brand/logo-light.svg'}
              alt="Verdicts"
              className="h-[30px] sm:h-[36px] w-auto object-contain"
            />
            {!scrolled && totalCount > 0 && (
              <span className="hidden lg:inline-block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] border-l border-[var(--divider)] pl-3 tabular-nums">
                {totalCount} {ui[1]}
              </span>
            )}
          </button>

          {/* Desktop Controls */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-2">
            {onSearchChange && (
              <label className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#C9A227] absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={ui[3]}
                  aria-label="Search rulings"
                  className="h-10 w-44 lg:w-52 rounded-[8px] spatial-pill pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#C9A227]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Clear search"
                    className="absolute right-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </label>
            )}
            {onSelectLegalNews && (
              <button
                type="button"
                onClick={onSelectLegalNews}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
                  isLegalNewsActive
                    ? 'border-[#C9A227] text-[var(--text-primary)] bg-[#C9A227]/12'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Newspaper className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>{ui[2]}</span>
              </button>
            )}

            {onLegalCategoryChange && legalCategories.length > 0 && (
              <ThemedHeaderDropdown
                label="Filter by legal category"
                icon={Layers}
                value={selectedLegalCategory}
                onChange={onLegalCategoryChange}
                maxWidth="max-w-[165px]"
                options={[
                  { value: '', label: ui[0] || 'All categories' },
                  ...legalCategories.map((name) => ({ value: name, label: name })),
                ]}
              />
            )}

            {onJurisdictionChange && (
              <div ref={jurisdictionRef} className="relative">
                <button
                  type="button"
                  aria-label="Filter by jurisdiction"
                  aria-haspopup="listbox"
                  aria-expanded={jurisdictionOpen}
                  onClick={() => setJurisdictionOpen((v) => !v)}
                  className="flex items-center gap-1.5 px-3 min-h-[40px] rounded-[8px] spatial-pill text-xs text-[var(--text-primary)] font-medium cursor-pointer max-w-[190px]"
                >
                  <Globe2 className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                  <span className="truncate">{selectedJurisdiction}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
                      jurisdictionOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {jurisdictionOpen && (
                    <motion.div
                      role="listbox"
                      aria-label="Jurisdictions"
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 top-[calc(100%+6px)] z-50 w-[min(90vw,280px)] max-h-[55vh] overflow-y-auto overscroll-contain rounded-[10px] border border-[var(--pill-border)] p-1.5 shadow-xl vd-card"
                    >
                      <div className="flex flex-col gap-0.5">
                        {jurisdictionOptions.map((j) => {
                          const active = selectedJurisdiction === j;
                          return (
                            <button
                              key={j}
                              type="button"
                              role="option"
                              aria-selected={active}
                              onClick={() => {
                                onJurisdictionChange(j);
                                setJurisdictionOpen(false);
                              }}
                              className={`w-full text-left px-3 py-2 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#C9A227] text-[#14213D] font-semibold'
                                  : 'text-[var(--text-primary)] hover:bg-[#C9A227]/15'
                              }`}
                            >
                              {j}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {onOpenBookmarks && (
              <button
                type="button"
                onClick={onOpenBookmarks}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-[8px] spatial-pill text-xs font-medium text-[var(--text-primary)] hover:border-[#C9A227] transition-colors cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>Saved</span>
                {bookmarkCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[#C9A227] text-[#14213D] text-[10px] font-bold leading-none tabular-nums">
                    {bookmarkCount}
                  </span>
                )}
              </button>
            )}

            {onLanguageChange && enabledLanguages.length > 1 && (
              <ThemedHeaderDropdown
                label="Language"
                icon={Languages}
                value={language}
                onChange={onLanguageChange}
                maxWidth="max-w-[130px]"
                options={enabledLanguages.map((code) => ({
                  value: code,
                  label: new Intl.DisplayNames([code], { type: 'language' }).of(code) || code,
                }))}
              />
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-10 h-10 rounded-[8px] spatial-pill flex items-center justify-center text-[#C9A227] hover:border-[#C9A227] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-[#14213D]" />}
            </button>

            {reader && (reader.name || reader.email) ? (
              <div ref={desktopProfileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Account menu"
                  title={reader.email || reader.name || 'Account'}
                  className="min-h-[40px] px-3.5 rounded-[8px] spatial-pill text-xs font-semibold text-[var(--text-primary)] border-[#C9A227]/60 cursor-pointer flex items-center gap-1.5 max-w-[160px]"
                >
                  <span className="truncate">{reader.name || (reader.email || '').split('@')[0]}</span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#C9A227]" />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Account options"
                    className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 rounded-[10px] border border-[#C9A227]/40 bg-[var(--bg-surface)] p-1.5 shadow-2xl"
                  >
                    <div className="px-3 py-2 mb-1 border-b border-[var(--border-subtle)]">
                      {reader.name && (
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {reader.name}
                        </p>
                      )}
                      {reader.email && (
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {reader.email}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogoutReader?.();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              onOpenLogin && (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  aria-label="Sign in"
                  title="Sign in"
                  className="w-10 h-10 rounded-[8px] flex items-center justify-center hover:opacity-90 transition cursor-pointer"
                  style={
                    isDark
                      ? { backgroundColor: '#C9A227', color: '#14213D' }
                      : { backgroundColor: '#14213D', color: '#FBF8F1' }
                  }
                >
                  <User className="w-4 h-4" />
                </button>
              )
            )}
          </nav>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-1">
            {onSearchChange && (
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen((prev) => {
                    const next = !prev;
                    if (next) setTimeout(() => mobileSearchRef.current?.focus(), 60);
                    return next;
                  });
                }}
                aria-label="Toggle search"
                aria-expanded={mobileSearchOpen}
                className="w-10 h-10 flex items-center justify-center text-[#C9A227] cursor-pointer"
              >
                {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
              </button>
            )}
            {reader && (reader.name || reader.email) ? (
              <div ref={mobileProfileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Account menu"
                  title={reader.email || reader.name || 'Account'}
                  className="w-10 h-10 flex items-center justify-center text-xs font-bold text-[#C9A227] cursor-pointer"
                >
                  {(reader.name || reader.email || 'U').slice(0, 2).toUpperCase()}
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Account options"
                    className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 rounded-[10px] border border-[#C9A227]/40 bg-[var(--bg-surface)] p-1.5 shadow-2xl"
                  >
                    <div className="px-3 py-2 mb-1 border-b border-[var(--border-subtle)]">
                      {reader.name && (
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {reader.name}
                        </p>
                      )}
                      {reader.email && (
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {reader.email}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogoutReader?.();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              onOpenLogin && (
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    onOpenLogin();
                  }}
                  aria-label="Sign in"
                  title="Sign in"
                  className="w-10 h-10 flex items-center justify-center cursor-pointer text-[var(--text-primary)]"
                >
                  <User className="w-5 h-5 text-[#C9A227]" />
                </button>
              )
            )}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-10 h-10 flex items-center justify-center text-[#C9A227] cursor-pointer"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5 text-[#14213D]" />}
            </button>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Open Verdicts menu"
              className="w-11 h-11 rounded-[8px] spatial-pill flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Expandable Search Bar under Header */}
        <AnimatePresence>
          {mobileSearchOpen && onSearchChange && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="pointer-events-auto md:hidden mx-auto max-w-7xl mt-2"
            >
              <div className="vd-navbar-glass rounded-[8px] p-2 flex items-center gap-2">
                <Search className="w-4 h-4 text-[#C9A227] shrink-0 ml-1.5" />
                <input
                  ref={mobileSearchRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onBlur={() => {
                    if (!searchQuery.trim()) setMobileSearchOpen(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setMobileSearchOpen(false);
                  }}
                  placeholder={ui[3]}
                  aria-label="Search rulings on mobile"
                  className="flex-1 min-w-0 h-10 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    setMobileSearchOpen(false);
                  }}
                  aria-label="Close search"
                  className="w-9 h-9 rounded-[8px] spatial-pill flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Bottom Sheet Menu */}
      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSheetOpen(false)}
            className="fixed inset-0 z-50 md:hidden bg-black/55 flex items-end"
            role="dialog"
            aria-modal="true"
            aria-label="Verdicts Menu"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[85vh] overflow-y-auto overscroll-contain vd-card rounded-t-[16px] rounded-b-none p-6 pb-8 space-y-5"
            >
              <div className="w-10 h-1 rounded-full bg-[var(--divider)] mx-auto" />
              <div className="flex items-center justify-between">
                <span className="font-editorial text-xl font-bold text-[var(--text-primary)]">
                  Verdicts Menu
                </span>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close menu"
                  className="w-10 h-10 rounded-[8px] spatial-pill flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {onLegalCategoryChange && legalCategories.length > 0 && (
                <div className="space-y-1.5">
                  <label className="vd-label-sc block">Legal Category</label>
                  <ThemedHeaderDropdown
                    label="Filter by legal category"
                    icon={Layers}
                    value={selectedLegalCategory}
                    onChange={(val) => {
                      onLegalCategoryChange(val);
                      setSheetOpen(false);
                    }}
                    fullWidth
                    options={[
                      { value: '', label: ui[0] || 'All categories' },
                      ...legalCategories.map((name) => ({ value: name, label: name })),
                    ]}
                  />
                </div>
              )}

              {onLanguageChange && enabledLanguages.length > 1 && (
                <div className="space-y-1.5">
                  <label className="vd-label-sc block">Language</label>
                  <ThemedHeaderDropdown
                    label="Language"
                    icon={Languages}
                    value={language}
                    onChange={(val) => {
                      onLanguageChange(val);
                      setSheetOpen(false);
                    }}
                    fullWidth
                    options={enabledLanguages.map((code) => ({
                      value: code,
                      label: new Intl.DisplayNames([code], { type: 'language' }).of(code) || code,
                    }))}
                  />
                </div>
              )}

            {onJurisdictionChange && (
                <div className="space-y-1.5">
                  <label className="vd-label-sc block">Jurisdiction</label>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={mobileJurisdictionOpen}
                    onClick={() => setMobileJurisdictionOpen((v) => !v)}
                    style={{ background: 'var(--input-bg)' }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[8px] border border-[var(--pill-border)] text-sm text-[var(--text-primary)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Globe2 className="w-4 h-4 text-[#C9A227] shrink-0" />
                      <span className="truncate">{selectedJurisdiction}</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
                        mobileJurisdictionOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {mobileJurisdictionOpen &&
                    typeof document !== 'undefined' &&
                    createPortal(
                      <div
                        onClick={() => setMobileJurisdictionOpen(false)}
                        className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55"
                      >
                        <div
                          role="listbox"
                          aria-label="Jurisdictions"
                          onClick={(e) => e.stopPropagation()}
                          className="w-full max-w-[340px] max-h-[65vh] overflow-y-auto overscroll-contain rounded-[12px] border border-[var(--pill-border)] vd-card p-2 space-y-1 shadow-2xl"
                        >
                          {jurisdictionOptions.map((j) => {
                            const active = selectedJurisdiction === j;
                            return (
                              <button
                                key={j}
                                type="button"
                                role="option"
                                aria-selected={active}
                                onClick={() => {
                                  onJurisdictionChange(j);
                                  setMobileJurisdictionOpen(false);
                                  setSheetOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2.5 rounded-[8px] text-sm font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#C9A227] text-[#14213D] font-semibold'
                                    : 'text-[var(--text-primary)] hover:bg-[#C9A227]/15'
                                }`}
                              >
                                {j}
                              </button>
                            );
                          })}
                        </div>
                      </div>,
                      document.body
                    )}
                </div>
              )}

              {onDateChange && (
                <div className="space-y-1.5">
                  <label htmlFor="vd-mobile-date" className="vd-label-sc block">Filter by Date</label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <input
                        id="vd-mobile-date"
                        type="date"
                        placeholder="dd/mm/yyyy"
                        value={selectedDate}
                        onChange={(e) => {
                          onDateChange(e.target.value);
                          setSheetOpen(false);
                        }}
                        style={{ background: 'var(--input-bg)' }}
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-[8px] border border-[var(--pill-border)] text-sm ${
                          selectedDate
                            ? 'text-[var(--text-primary)]'
                            : 'text-transparent [&::-webkit-datetime-edit]:text-transparent'
                        }`}
                      />
                      {!selectedDate && (
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--text-muted)]">
                          dd/mm/yyyy
                        </span>
                      )}
                    </div>
                    {selectedDate && (
                      <button
                        type="button"
                        onClick={() => {
                          onDateChange('');
                          setSheetOpen(false);
                        }}
                        className="min-h-[44px] px-3 rounded-[8px] spatial-pill text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              )}

              {onSelectLegalNews && (
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    onSelectLegalNews();
                  }}
                  className={`w-full min-h-[44px] px-4 py-3 rounded-[8px] flex items-center justify-between text-sm font-semibold cursor-pointer ${
                    isLegalNewsActive
                      ? 'bg-[#C9A227] text-[#14213D]'
                      : 'spatial-pill text-[var(--text-primary)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Newspaper className="w-4 h-4" />
                    {ui[2]}
                  </span>
                </button>
              )}

              {onSelectCategory && (
                <div className="space-y-2">
                  <label className="vd-label-sc block">Categories</label>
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
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#C9A227] text-[#14213D]'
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
                  className="w-full min-h-[44px] px-4 py-3 rounded-[8px] spatial-pill flex items-center justify-between text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-[#C9A227]" />
                    Saved Rulings
                  </span>
                  <span className="px-2 py-0.5 rounded-[4px] bg-[#C9A227] text-[#14213D] text-xs font-bold tabular-nums">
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
