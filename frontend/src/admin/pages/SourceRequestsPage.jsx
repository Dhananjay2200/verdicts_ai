import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Mail, Plus, RefreshCw, XCircle } from 'lucide-react';

const STATUS_STYLE = {
  sent: { bg: 'rgba(22,163,74,0.12)', color: '#15803d', icon: CheckCircle2, label: 'Sent' },
  pending: { bg: 'rgba(201,162,39,0.14)', color: '#9a740e', icon: Clock, label: 'Pending' },
  rejected: { bg: 'rgba(122,31,43,0.12)', color: '#7A1F2B', icon: XCircle, label: 'Rejected' },
};

export default function SourceRequestsPage({ token = '', articles = [], onShowToast }) {
  const [requests, setRequests] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);

  const [articleId, setArticleId] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/admin-ops/source-requests', { headers });
      if (res.ok) {
        const data = await res.json();
        if (!Array.isArray(data.requests)) throw new Error('Invalid inbox response.');
        setRequests(data.requests);
        setLoadError('');
      } else {
        setLoadError('Unable to load the inbox (HTTP ' + res.status + ').');
      }
    } catch {
      setLoadError('Unable to reach the source requests inbox.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const openRequest = (req) => {
    setSelected(req);
    setEmailTo(req.requester_email || '');
    setEmailSubject(`Verified Sources: ${req.article_title || 'Verdicts Article'}`);
    const srcLines = (req.stored_sources || []).map((s) => `- ${s.label}: ${s.value}`).join('\n');
    setEmailBody(
      `Hello ${req.requester_name || 'Reader'},\n\nThank you for contacting Verdicts. Below are the stored primary sources for "${req.article_title || req.url || 'the requested article'}":\n\n${srcLines || '- Primary judicial record on file in Verdicts Editorial Archive'}\n\nRegards,\nVerdicts Editorial Team`
    );
    setRejectReason(req.rejection_reason || '');
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/v1/admin-ops/source-requests', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requester_name: requesterName,
          requester_email: requesterEmail,
          article_id: articleId ? Number(articleId) : null,
          url,
          notes,
        }),
      });
      if (res.ok) {
        setRequesterName('');
        setRequesterEmail('');
        setArticleId('');
        setUrl('');
        setNotes('');
        onShowToast?.('Source request added to inbox.');
        await loadRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        onShowToast?.(typeof data.detail === 'string' ? data.detail : 'Could not create the request.', 'error');
      }
    } catch {
      onShowToast?.('Connection failed. Refresh the inbox before retrying.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmail = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/admin-ops/source-requests/${selected.id}/send-email`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ recipient_email: emailTo, subject: emailSubject, body: emailBody }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onShowToast?.(data.note || 'Sources sent by email.');
        setSelected(null);
        await loadRequests();
      } else {
        onShowToast?.(typeof data.detail === 'string' ? data.detail : 'Could not send email.', 'error');
      }
    } catch {
      onShowToast?.('Email delivery could not be confirmed. Check the inbox before retrying.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selected || !rejectReason.trim()) {
      onShowToast?.('Please enter a rejection reason.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/admin-ops/source-requests/${selected.id}/reject`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ reason: rejectReason.trim(), notify_existing: selected.status === "rejected" }),
      });
      if (res.ok) {
        const outcome = await res.json();
        onShowToast?.(outcome.emailed ? 'Rejected and emailed.' : 'Rejected. ' + outcome.note);
        setSelected(null);
        await loadRequests();
      } else {
        const error = await res.json().catch(() => ({}));
        onShowToast?.(error.detail || 'Unable to save the rejection.');
      }
    } catch {
      onShowToast?.('Connection failed. Refresh the inbox before retrying.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: '#C9A227' }}>Sources</p>
          <h1 className="text-2xl font-bold mt-1" style={{ fontFamily: 'var(--vd-font-display)', color: 'var(--vd-text)' }}>
            Source Requests Inbox
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--vd-text-muted)' }}>
            Review reader/editor source requests, inspect stored article citations, send sources by email, or reject with a reason.
          </p>
        </div>
        <button
          type="button"
          onClick={loadRequests}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
          style={{ borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="vd-card p-5 space-y-3.5 h-fit">
          <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--vd-text)' }}>
            <Plus size={16} style={{ color: '#C9A227' }} /> Log Source Request
          </h2>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--vd-text-muted)' }}>
              Linked Article
            </label>
            <select
              value={articleId}
              onChange={(e) => setArticleId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            >
              <option value="">Select article (optional)</option>
              {articles.slice(0, 60).map((a) => (
                <option key={a.id} value={a.id}>{a.title?.slice(0, 70)}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="Requester name"
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            />
            <input
              type="email"
              value={requesterEmail}
              onChange={(e) => setRequesterEmail(e.target.value)}
              placeholder="Requester email"
              className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
              style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            />
          </div>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Article or portal URL (optional)"
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
            style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
          />
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Request details or citation question..."
            className="w-full px-3 py-2 rounded-lg border text-xs outline-none resize-none"
            style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ background: '#14213D', color: '#FBF8F1' }}
          >
            Add to Inbox
          </button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          <div className="vd-card overflow-hidden">
            {loading ? (
              <p className="p-6 text-xs" style={{ color: 'var(--vd-text-muted)' }}>Loading source requests...</p>
            ) : loadError ? (
              <p className="p-6 text-sm" role="alert">{loadError}</p>
            ) : requests.length === 0 ? (
              <p className="p-6 text-xs" style={{ color: 'var(--vd-text-muted)' }}>No source requests in the inbox yet.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--vd-border)' }}>
                {requests.map((r) => {
                  const st = STATUS_STYLE[r.status] || STATUS_STYLE.pending;
                  const StIcon = st.icon;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => openRequest(r)}
                      className="w-full text-left p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-black/5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate" style={{ color: 'var(--vd-text)' }}>
                          {r.article_title || r.url || `Request #${r.id}`}
                        </p>
                        <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--vd-text-muted)' }}>
                          {r.requester_name || 'Reader'} {r.requester_email ? `(${r.requester_email})` : ''} · {r.notes || 'Source verification'}
                        </p>
                      </div>
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0"
                        style={{ background: st.bg, color: st.color }}
                      >
                        <StIcon size={12} /> {st.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {selected && (
            <div className="vd-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--vd-border)' }}>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: 'var(--vd-text)' }}>
                    {selected.article_title || selected.url || `Request #${selected.id}`}
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--vd-text-muted)' }}>
                    From: {selected.requester_name || 'Reader'} ({selected.requester_email || 'No email'})
                  </p>
                </div>
                <button type="button" onClick={() => setSelected(null)} className="text-xs font-semibold cursor-pointer" style={{ color: 'var(--vd-text-muted)' }}>
                  Close
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#C9A227' }}>
                  Stored Article Sources
                </p>
                {(selected.stored_sources || []).length > 0 ? (
                  <div className="space-y-1.5">
                    {selected.stored_sources.map((s, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg border" style={{ borderColor: 'var(--vd-border)' }}>
                        <span className="font-semibold" style={{ color: 'var(--vd-text)' }}>{s.label}:</span>
                        <span className="truncate flex-1" style={{ color: 'var(--vd-text-muted)' }}>{s.value}</span>
                        {String(s.value).startsWith('http') && (
                          <a href={s.value} target="_blank" rel="noopener noreferrer" style={{ color: '#C9A227' }}>
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--vd-text-muted)' }}>No external URLs stored on this record; template pre-filled below.</p>
                )}
              </div>

              <div className="space-y-2.5 pt-2">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--vd-text-muted)' }}>
                  Send Sources by Email (Owner / Editor)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="Recipient email"
                    className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
                    style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
                  />
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Email subject"
                    className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
                    style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
                  />
                </div>
                <textarea
                  rows={5}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
                  style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
                />
                <button
                  type="button"
                  disabled={busy || selected.status !== 'pending'}
                  onClick={handleSendEmail}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
                  style={{ background: '#14213D', color: '#FBF8F1' }}
                >
                  <Mail size={14} style={{ color: '#C9A227' }} /> Send Sources by Email
                </button>
              </div>

              <div className="border-t pt-4 space-y-2" style={{ borderColor: 'var(--vd-border)' }}>
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#7A1F2B' }}>
                  Or Reject with Reason
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason for rejecting request..."
                    className="flex-1 px-3 py-2 rounded-lg border text-xs outline-none"
                    style={{ background: 'var(--vd-bg)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
                  />
                  <button
                    type="button"
                    disabled={busy || selected.status === 'sent' || Boolean(selected.sent_email_body)}
                    onClick={handleReject}
                    className="px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer"
                    style={{ background: '#7A1F2B' }}
                  >
                    {selected.status === 'rejected' ? (selected.sent_email_body ? 'Rejection sent' : 'Email rejection') : 'Reject'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
