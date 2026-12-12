import React from 'react';
import { ArrowLeft, Scale } from 'lucide-react';

const PAGES = {
  'editorial-policy': {
    title: 'Editorial Policy',
    sections: [
      {
        heading: 'Fact-Verified Judicial Reporting',
        body: 'Verdicts (verdicts.in) publishes Supreme Court & High Court judgment summaries, statutory explainers, and legal news dispatches. Every article is written in plain, original language grounded strictly in official court orders, gazette notifications, and legislative records.',
      },
      {
        heading: 'Legal Desk Attribution & Source Records',
        body: 'Articles are published under the Verdicts Legal Desk byline. We never name victims of sexual offences or minors in legal proceedings, and we state the court, bench, and date whenever available.',
      },
    ],
  },
  corrections: {
    title: 'Corrections Policy',
    sections: [
      {
        heading: 'Judicial Record Updates',
        body: 'When a higher bench modifies, stays, or clarifies an order, or if a factual error is identified, our editorial desk updates the dispatch promptly and updates the published timestamp.',
      },
      {
        heading: 'Request a Correction',
        body: 'To report a citation or factual correction on verdicts.in, please submit the article code via our Request a Source page or contact our grievance desk.',
      },
    ],
  },
  terms: {
    title: 'Terms of Use',
    sections: [
      {
        heading: 'Informational Access',
        body: 'All legal explainers, judgment summaries, and dispatches on verdicts.in are published for public legal literacy and informational access. Automated bulk scraping or commercial redistribution without permission is prohibited.',
      },
    ],
  },
  disclaimer: {
    title: 'Legal Disclaimer',
    sections: [
      {
        heading: 'Not Legal Advice',
        body: 'General legal information, not legal advice. Consult a lawyer for your situation. Nothing published on verdicts.in creates an advocate-client relationship.',
      },
    ],
  },
  grievance: {
    title: 'Grievance Officer',
    sections: [
      {
        heading: 'Grievance Redressal (India IT Rules)',
        body: 'For content grievances, court-order privacy redactions, or compliance inquiries regarding verdicts.in, write to grievance@kalpitevolution.com. Complaints are acknowledged within 24 hours and resolved within 15 days.',
      },
    ],
  },
  credits: {
    title: 'Image Credits',
    sections: [
      {
        heading: 'Licensed Photography & Media',
        body: 'Images from Pixabay and Pexels under their licences. All media assets are stored locally and served with proper attribution records.',
      },
    ],
  },
};

export default function TrustPage({ pageKey = 'editorial-policy', onBack }) {
  const page = PAGES[pageKey] || PAGES['editorial-policy'];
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

      <article className="spatial-glass border border-[var(--divider)] p-6 sm:p-10 space-y-6">
        <header className="flex items-start gap-4 border-b border-[var(--divider)] pb-5">
          <span className="w-11 h-11 rounded-lg border border-[var(--divider)] bg-[var(--bg-card)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-brass)]">
              Verdicts Legal Broadsheet · verdicts.in
            </p>
            <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[var(--text-primary)] mt-1">
              {page.title}
            </h1>
          </div>
        </header>

        <div className="space-y-5 text-sm text-[var(--text-secondary)] leading-relaxed">
          {page.sections.map((sec) => (
            <section key={sec.heading} className="space-y-1.5">
              <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)]">{sec.heading}</h2>
              <p>{sec.body}</p>
            </section>
          ))}
        </div>
      </article>
    </section>
  );
}
