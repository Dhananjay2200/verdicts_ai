import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Send } from 'lucide-react';

export default function RequestSourcePage({ onBack }) {
  const [articleCodeOrUrl, setArticleCodeOrUrl] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus({ type: '', message: '' });
    try {
      const res = await fetch('/api/v1/admin-ops/public/source-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          article_code_or_url: articleCodeOrUrl,
          requester_name: name,
          requester_email: email,
          reason,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not submit request.');
      setStatus({ type: 'success', message: data.message || 'Source request received. Our legal desk will email you the recorded sources.' });
      setArticleCodeOrUrl('');
      setName('');
      setEmail('');
      setReason('');
    } catch (err) {
      setStatus({ type: 'error', message: err?.message || 'Submission failed. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-3xl mx-auto py-4 sm:py-6">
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

      <div className="spatial-glass border border-[var(--divider)] p-6 sm:p-10 space-y-6">
        <header className="flex items-start gap-4 border-b border-[var(--divider)] pb-5">
          <span className="w-11 h-11 rounded-lg border border-[var(--divider)] bg-[var(--bg-card)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-brass)]">verdicts.in</p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1">Request a Source</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              We keep the sources for every article on record. Enter the article code or URL and we will email them to you.
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Article Code or URL *</label>
            <input
              type="text"
              required
              placeholder="e.g. VD-261210-0042 or https://verdicts.in/article/..."
              value={articleCodeOrUrl}
              onChange={(e) => setArticleCodeOrUrl(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg bg-[var(--bg-card)] border border-[var(--divider)] text-[var(--text-primary)]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Your Name *</label>
              <input
                type="text"
                required
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg bg-[var(--bg-card)] border border-[var(--divider)] text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Email Address *</label>
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg bg-[var(--bg-card)] border border-[var(--divider)] text-[var(--text-primary)]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Reason (Optional)</label>
            <textarea
              rows={3}
              placeholder="Specify the citation or record you need verified..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-3.5 rounded-lg bg-[var(--bg-card)] border border-[var(--divider)] text-[var(--text-primary)]"
            />
          </div>

          {status.message && (
            <p className={`text-xs font-semibold px-3.5 py-2.5 rounded-lg ${status.type === 'success' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'}`}>
              {status.message}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-60"
            style={{ background: '#14213D', color: '#FBF8F1' }}
          >
            <Send className="w-3.5 h-3.5" style={{ color: '#C9A227' }} />
            <span>{submitting ? 'Submitting...' : 'Submit Source Request'}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
