import React, { useEffect } from 'react';
import { X, ShieldCheck } from 'lucide-react';

export default function PrivacyPolicyModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111827]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verdicts-privacy-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] bg-[#FFFFFF] border-2 border-[#111827] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#F8F9FA] border-b border-[#D1D5DB] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 border border-[#D1D5DB] bg-[#FFFFFF] text-[#1E3A5F] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="verdicts-privacy-title"
                className="font-serif-headline text-xl font-bold text-[#111827]"
              >
                Privacy Policy
              </h2>
              <p className="text-xs text-[#4B5563]">Verdicts Legal Broadsheet • verdicts.in</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Privacy Policy"
            className="w-8 h-8 border border-[#D1D5DB] bg-[#FFFFFF] text-[#4B5563] hover:text-[#111827] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-[#374151] leading-relaxed">
          <p className="text-xs text-[#6B7280]">Effective Date: December 1, 2026</p>

          <section className="space-y-1.5">
            <h3 className="font-serif-headline font-bold text-[#111827]">1. Public Judicial Access &amp; No Tracking Profiles</h3>
            <p>
              Verdicts (<strong>verdicts.in</strong>) provides open public access to court rulings, constitutional analyses, and legal news dispatches. Visitors can browse, filter, and read all published legal briefs without registration or personal profiling.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-serif-headline font-bold text-[#111827]">2. Local Storage &amp; Administrative Sessions</h3>
            <p>
              Any local reading preferences remain inside your browser. Administrative access (<code>/admin</code>) requires credential authentication on every visit and uses short-lived tokens and <code>HttpOnly</code> security cookies restricted exclusively to authorized administrators.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-serif-headline font-bold text-[#111827]">3. Server Telemetry &amp; Caching</h3>
            <p>
              Our infrastructure processes minimal HTTP request headers (IP address, request timestamps, and cache headers) solely for edge performance caching, DDoS protection, and uptime reliability.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-serif-headline font-bold text-[#111827]">4. Official Court Links, Media &amp; Social Channels</h3>
            <p>
              Articles link directly to official court filings, judicial registries, licensed photographic media, and our official social channels (YouTube, Instagram, Facebook, and X). External sites operate under their own privacy policies.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-serif-headline font-bold text-[#111827]">5. Inquiries</h3>
            <p>
              For privacy or judicial record correction requests concerning <strong>verdicts.in</strong>, please contact us via our official channels linked in the footer.
            </p>
          </section>
        </div>

        <div className="px-6 py-4 bg-[#F8F9FA] border-t border-[#D1D5DB] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#1E3A5F] hover:bg-[#162C49] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
