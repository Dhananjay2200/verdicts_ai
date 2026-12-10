import React, { useState } from 'react';
import { Globe, Plus, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { getSourceRequests, submitSourceRequest } from '../api/adminMockService';

const STATUS_STYLE = {
  approved: { bg: 'rgba(22,163,74,0.12)', color: '#15803d', icon: CheckCircle2, label: 'Approved' },
  pending: { bg: 'rgba(201,162,39,0.14)', color: '#9a740e', icon: Clock, label: 'Under Review' },
  rejected: { bg: 'rgba(122,31,43,0.12)', color: '#7A1F2B', icon: XCircle, label: 'Declined' },
};

export default function SourceRequestsPage({ onShowToast }) {
  const [requests, setRequests] = useState(() => getSourceRequests());
  const [url, setUrl] = useState('');
  const [court, setCourt] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!url.trim()) return;
    const created = submitSourceRequest({ url: url.trim(), court: court.trim() || 'High Court', notes: notes.trim() });
    setRequests((prev) => [created, ...prev]);
    setUrl('');
    setCourt('');
    setNotes('');
    onShowToast?.('Source request logged for pipeline verification.');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: '#C9A227' }}>Sources</p>
        <h1 className="text-2xl font-bold mt-1" style={{ fontFamily: 'var(--vd-font-display)', color: 'var(--vd-text)' }}>
          Source Whitelist & Court Feed Requests
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--vd-text-muted)' }}>
          Propose new official court portals, gazette feeds, or legal reporters for automated ingestion.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSubmit} className="vd-card p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--vd-text)' }}>
            <Plus size={16} style={{ color: '#C9A227' }} /> Request New Source
          </h2>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>
              Feed / Portal URL
            </label>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://sci.gov.in/judgments"
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>
              Court / Jurisdiction
            </label>
            <input
              type="text"
              value={court}
              onChange={(e) => setCourt(e.target.value)}
              placeholder="e.g. Delhi High Court"
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--vd-text-muted)' }}>
              Editorial Rationale
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Why this primary source improves coverage..."
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none resize-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
            style={{ background: '#14213D', color: '#FBF8F1' }}
          >
            Submit Source Request
          </button>
        </form>

        <div className="lg:col-span-2 vd-card overflow-hidden">
          <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--vd-border)' }}>
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--vd-text-muted)' }}>
              Recent Requests ({requests.length})
            </span>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--vd-border)' }}>
            {requests.map((req) => {
              const st = STATUS_STYLE[req.status] || STATUS_STYLE.pending;
              const Icon = st.icon;
              return (
                <div key={req.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Globe size={14} style={{ color: '#C9A227' }} />
                      <span className="text-sm font-semibold truncate" style={{ color: 'var(--vd-text)' }}>{req.court}</span>
                    </div>
                    <p className="text-xs truncate mt-0.5" style={{ color: 'var(--vd-text-muted)' }}>{req.url}</p>
                    {req.notes && <p className="text-[11px] mt-1 opacity-80" style={{ color: 'var(--vd-text-muted)' }}>{req.notes}</p>}
                  </div>
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold"
                    style={{ background: st.bg, color: st.color }}
                  >
                    <Icon size={12} /> {st.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
