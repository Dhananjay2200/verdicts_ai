import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export default function PrivacyPolicyPage({ onBack }) {
  return (
    <section className="max-w-4xl mx-auto py-4 sm:py-6">
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-brass)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>
      </div>

      <article className="spatial-glass border border-[var(--divider)] p-6 sm:p-10 space-y-8">
        <header className="flex items-start gap-4 border-b border-[var(--divider)] pb-6">
          <span className="w-11 h-11 rounded-lg border border-[var(--divider)] bg-[var(--bg-card)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-brass)]">
              Verdicts Legal Broadsheet · verdicts.in
            </p>
            <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[var(--text-primary)] mt-1">
              Privacy Policy
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Effective Date: December 1, 2026
            </p>
          </div>
        </header>

        <div className="space-y-6 text-sm text-[var(--text-secondary)] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
              1. Public Judicial Access &amp; No Tracking Profiles
            </h2>
            <p>
              Verdicts (<strong className="text-[var(--text-primary)]">verdicts.in</strong>) provides open public access to court rulings, constitutional analyses, and legal news dispatches. Visitors can browse, filter, and read all published legal briefs without registration or personal profiling.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
              2. Local Bookmarks &amp; Administrative Sessions
            </h2>
            <p>
              Saved bookmarks and reading preferences (such as dark or light theme) remain inside your browser&apos;s local storage. Administrative access (<code className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--divider)] text-[var(--text-primary)]">/admin</code>) requires credential authentication and uses short-lived tokens restricted exclusively to authorized administrators.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
              3. Server Telemetry &amp; Caching
            </h2>
            <p>
              Our infrastructure processes minimal aggregate visit and HTTP request metadata (path, device family, approximate region, request timestamps, and cache headers) solely for edge performance caching, DDoS protection, and uptime reliability.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
              4. Official Court Links, Media &amp; Social Channels
            </h2>
            <p>
              Articles link directly to official court filings, judicial registries, licensed photographic media, and our official social channels (YouTube, Instagram, Facebook, and X). External sites operate under their own privacy policies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
              5. Inquiries &amp; Judicial Record Corrections
            </h2>
            <p>
              For privacy or judicial record correction requests concerning <strong className="text-[var(--text-primary)]">verdicts.in</strong>, please reach out via our official contact options in the footer or through{' '}
              <a
                href="https://kalpitevolution.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent-brass)] font-semibold hover:underline"
              >
                kalpitevolution.com
              </a>.
            </p>
          </section>
        </div>
      </article>
    </section>
  );
}
