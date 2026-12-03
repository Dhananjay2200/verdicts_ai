import React from 'react';
import { Scale, ShieldCheck } from 'lucide-react';

export default function BroadsheetFooter({ onGoHome, onOpenPrivacy }) {
  const year = new Date().getFullYear();
  return (
    <footer className="px-3 sm:px-6 lg:px-8 pb-6 mt-14">
      <div className="max-w-7xl mx-auto spatial-glass rounded-3xl px-6 sm:px-8 py-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-8 border-b border-[var(--divider)]">
          <div className="max-w-md">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6A3483] to-[#4A2160] text-[#F2B84B] flex items-center justify-center shadow-sm">
                <Scale className="w-4 h-4" />
              </span>
              <span className="font-editorial text-xl font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                Verdicts AI
              </span>
            </button>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              Authoritative Court Rulings, Judicial Precedents &amp; Global Legal News — verified citations, ratio decidendi briefs, and constitutional analysis.
            </p>
          </div>

          <div className="text-xs text-[var(--text-secondary)] space-y-1">
            <div className="font-semibold text-[var(--text-primary)] uppercase tracking-wider text-[11px]">
              Editorial Standards
            </div>
            <p>11-Dimension Legal Accuracy &amp; Citation Audit</p>
            <p>10 Global Jurisdictions · 12 Practice Categories</p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <span>&copy; {year} Verdicts AI (verdicts.in). All rights reserved.</span>
          {onOpenPrivacy && (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#F2B84B]" />
              <span>Privacy Policy</span>
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
