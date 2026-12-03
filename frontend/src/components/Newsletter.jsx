import React, { useState } from 'react';
import { Check, ArrowRight } from 'lucide-react';

export default function Newsletter() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail('');
  };

  return (
    <section aria-label="Newsletter" className="py-8 sm:py-12">
      <div className="relative overflow-hidden spatial-glass-elevated rounded-[30px] p-7 sm:p-10 lg:p-12">
        {/* Faint Spotlight Glow */}
        <div
          aria-hidden="true"
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[480px] h-64 rounded-full blur-3xl opacity-30 pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(217,168,69,0.45), transparent 70%)' }}
        />

        <div className="relative z-10 max-w-2xl mx-auto text-center space-y-4">
          <span className="text-[11px] uppercase tracking-[0.24em] text-[var(--accent-brass)] font-semibold">
            Weekly Chambers Dispatch
          </span>
          <h2 className="font-editorial text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
            Every landmark verdict, distilled every Sunday.
          </h2>
          <p className="prose-measure mx-auto text-sm sm:text-base text-[var(--text-secondary)]">
            Plain-English summaries of appellate rulings, dissents, and constitutional shifts—without legalese or spam.
          </p>

          {submitted ? (
            <div className="inline-flex items-center gap-2 px-5 py-3 rounded-full spatial-pill text-sm font-semibold text-[var(--accent-brass)]">
              <Check className="w-4 h-4" />
              <span>Subscribed to Verdict Desk</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="max-w-md mx-auto pt-2 flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                aria-label="Email address"
                style={{ background: 'var(--input-bg)' }}
                className="flex-1 px-4 py-3 rounded-full border border-[var(--pill-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-brass)]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-6 py-3 rounded-full bg-[var(--accent-brass)] text-[#0E1730] text-sm font-semibold hover:brightness-110 transition-all cursor-pointer shrink-0"
              >
                <span>Subscribe</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
