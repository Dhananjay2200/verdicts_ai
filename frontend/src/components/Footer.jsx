import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, LoaderCircle, Scale, ShieldCheck } from 'lucide-react';
import { sendFooterContactMail } from '../services/api';

const SOCIAL_LINKS = [
  {
    name: 'YouTube',
    href: 'https://www.youtube.com/',
    icon: (
      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.52 3.55 12 3.55 12 3.55s-7.52 0-9.38.51A3.02 3.02 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14c1.86.51 9.38.51 9.38.51s7.52 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.25 3.6-6.25 3.6z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/verdicts.ai/',
    icon: (
      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/',
    icon: (
      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
  {
    name: 'X (Twitter)',
    href: 'https://x.com/',
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18.244 2H21.5l-7.11 8.13L22.75 22h-6.54l-5.12-6.7L5.23 22H1.97l7.6-8.69L1.5 2h6.7l4.63 6.12L18.244 2zm-1.14 18h1.8L7.23 3.9H5.3L17.104 20z" />
      </svg>
    ),
  },
];

const DEFAULT_TOPICS = [
  'Constitutional Law',
  'Criminal Justice',
  'Tech & Privacy',
  'Corporate & Antitrust',
  'Human Rights',
  'Environmental Law',
];

export default function Footer({
  categories = [],
  onSelectCategory,
  onOpenAll,
  onGoHome,
  onOpenPrivacy,
}) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusError, setStatusError] = useState(false);
  const [infoModal, setInfoModal] = useState(null);
  const year = new Date().getFullYear();
  const topicList = (categories.length > 0 ? categories : DEFAULT_TOPICS).slice(0, 8);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim() || sending) return;
    setSending(true);
    setStatusMsg('');
    setStatusError(false);
    try {
      await sendFooterContactMail(email.trim(), message.trim());
      setStatusMsg('Sent! Your message has been delivered.');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatusError(true);
      setStatusMsg(err.message || 'Could not send email right now.');
    } finally {
      setSending(false);
    }
  };

  return (
    <footer className="px-3 sm:px-6 lg:px-8 pb-8 pt-6 mt-10">
      <div className="max-w-7xl mx-auto spatial-glass rounded-[28px] p-6 sm:p-8 lg:p-10 text-[var(--text-primary)]">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.05fr_1.35fr_0.75fr_1fr] gap-8 items-start">
          {/* 1. Brand Column */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={onGoHome}
              className="group w-full text-left spatial-pill rounded-[28px] p-5 flex items-center gap-4 cursor-pointer transition-colors hover:border-[var(--accent-brass)]"
            >
              <span className="w-12 h-12 rounded-full bg-[var(--accent-brass)] text-[#0B0E14] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:rotate-45 shadow-md">
                <Scale className="w-6 h-6" />
              </span>
              <div>
                <div className="font-editorial text-2xl font-bold tracking-tight leading-none text-[var(--text-primary)]">
                  Verdict <span className="text-[var(--accent-brass)]">Desk</span>
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  Court rulings from every bench
                </div>
              </div>
            </button>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Plain-English court rulings, landmark judicial precedents, and constitutional analysis shared with readers worldwide.
            </p>

            <div className="flex items-center gap-2.5">
              {SOCIAL_LINKS.map((s) => (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Verdict Desk on ${s.name}`}
                  className="w-[46px] h-[46px] rounded-[14px] spatial-pill text-[var(--text-secondary)] hover:text-[var(--accent-brass)] hover:border-[var(--accent-brass)] flex items-center justify-center transition-colors"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* 2. Explore Topics Column */}
          <div className="space-y-4">
            <h3 className="text-center font-editorial text-xl font-bold text-[var(--text-primary)]">
              Explore Topics
            </h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
              {topicList.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory?.(cat)}
                  className="group cursor-pointer text-left text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent-brass)] transition-all duration-200 hover:translate-x-1 inline-flex items-center justify-between gap-1 py-1"
                >
                  <span className="truncate">{cat}</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenAll || onGoHome}
                className="col-span-2 mt-2 pt-2 border-t border-[var(--divider)] cursor-pointer text-center text-sm font-bold text-[var(--accent-brass)] hover:underline inline-flex items-center justify-center gap-1"
              >
                <span>All stories</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3. Quick Links Column */}
          <div className="space-y-4">
            <h3 className="font-editorial text-xl font-bold text-[var(--text-primary)]">
              Quick Links
            </h3>
            <div className="flex flex-col items-start gap-2.5">
              {[
                { label: 'Home', action: onGoHome },
                { label: 'About Us', action: () => setInfoModal('about') },
                { label: 'Contact Us', action: () => setInfoModal('contact') },
                { label: 'Privacy Policy', action: onOpenPrivacy },
              ].map((lnk) => (
                <button
                  key={lnk.label}
                  type="button"
                  onClick={lnk.action}
                  className="group cursor-pointer text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent-brass)] transition-all duration-200 hover:translate-x-1 inline-flex items-center gap-1.5 py-1"
                >
                  <span>{lnk.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                </button>
              ))}
            </div>
          </div>

          {/* 4. Reach Us Column */}
          <div className="space-y-4">
            <h3 className="font-editorial text-xl font-bold text-[var(--text-primary)]">
              Reach Us
            </h3>
            <div className="spatial-pill rounded-2xl p-4 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                SEND US A MAIL
              </div>
              <form onSubmit={handleSubscribe} className="space-y-2.5">
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Your message (optional)"
                  aria-label="Your message"
                  className="w-full h-9 px-3.5 rounded-xl bg-black/15 border border-[var(--glass-border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-brass)]"
                />
                <div className="flex items-center gap-2">
                  <label htmlFor="vd-footer-email" className="sr-only">Your email</label>
                  <input
                    id="vd-footer-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email"
                    className="flex-1 min-w-0 h-10 px-4 rounded-full bg-black/15 border border-[var(--glass-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-brass)]"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    aria-label="Send mail"
                    className="w-10 h-10 rounded-full bg-[var(--accent-brass)] hover:opacity-90 disabled:opacity-60 text-[#0B0E14] flex items-center justify-center shrink-0 cursor-pointer transition-opacity"
                  >
                    {sending ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </form>
              {statusMsg && (
                <p className={`text-xs font-medium ${statusError ? 'text-rose-400' : 'text-[var(--accent-brass)]'}`}>{statusMsg}</p>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Divider Bar */}
        <div className="mt-8 pt-5 border-t border-[var(--divider)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <div>
            &copy; {year}{' '}
            <a
              href="https://kalpitevolution.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--accent-brass)] hover:underline"
            >
              Kalpit Evolution
            </a>
            . All rights reserved.
          </div>

          {onOpenPrivacy && (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-brass)] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[var(--accent-brass)]" />
              <span>Privacy Policy</span>
            </button>
          )}
        </div>
      </div>

      {infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setInfoModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="spatial-glass-elevated text-[var(--text-primary)] max-w-lg w-full rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--divider)] pb-3">
              <h3 className="font-editorial text-2xl font-bold">
                {infoModal === 'about' ? 'About Verdict Desk' : 'Contact Us'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-3 py-1.5 rounded-xl spatial-pill text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {infoModal === 'about' ? (
                <p>
                  Verdict Desk (verdicts.in) translates landmark court rulings and constitutional decisions into plain English, developed by Kalpit Evolution.
                </p>
              ) : (
                <p>
                  Reach our editorial team at <span className="font-semibold">hello@verdicts.in</span> or via{' '}
                  <a href="https://kalpitevolution.com/" target="_blank" rel="noopener noreferrer" className="text-[var(--accent-brass)] font-semibold hover:underline">
                    kalpitevolution.com
                  </a>.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
