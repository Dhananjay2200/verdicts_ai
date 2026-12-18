import { articleLabels } from '../../services/articleLabels';
import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pin,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatVerdictDate } from '../../services/api';
import { getLegalSensitivityFlags } from '../api/adminMockService';

const TABS = [
  { id: 'PUBLISHED', label: 'Published' },
  { id: 'DRAFT', label: 'Drafts' },
  { id: 'READY', label: 'Ready' },
  { id: 'IN_REVIEW', label: 'Held' },
  { id: 'REJECTED', label: 'Rejected' },
  { id: 'ARCHIVED', label: 'Archived' },
  { id: 'COMMENTS', label: 'Comments' },
];

const PAGE_SIZE = 100;

function CourtCategory({ article }) {
  const { stored, court, category } = articleLabels(article);
  return (
    <td className="p-3 max-w-[180px] whitespace-normal break-words">
      {court && <div className="font-semibold" title={stored ? undefined : 'Court type from headline'}>{court}</div>}
      <div className={court ? 'text-xs opacity-75 mt-1' : ''}>
        {category || (court ? 'Uncategorized' : 'No court or category listed')}
      </div>
    </td>
  );
}

export default function ArticlesPage({
  articles = [],
  categories = [],
  comments = [],
  onPreviewArticle,
  onPublishArticle,
  onBatchPublish,
  onReplaceImage,
  onPin,
  pinnedId = null,
  onToggleStatus,
  onDeleteArticle,
  onToggleCommentVisibility,
  onDeleteComment,
  onRefresh,
}) {
  const [tab, setTab] = useState('PUBLISHED');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [minQuality, setMinQuality] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => {
    if (tab === 'COMMENTS') return [];
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (a.status !== tab) return false;
      if (catFilter && a.category !== catFilter) return false;
      if (dateFilter) {
        const raw = a.published_at || a.created_at;
        if (!raw) return false;
        const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(raw));
        if (ymd !== dateFilter) return false;
      }
      if (minQuality > 0 && Number(a.score || 0) < minQuality) return false;
      if (!q) return true;
      return `${a.title} ${a.slug} ${a.citation || ''} ${a.article_code || ''}`.toLowerCase().includes(q);
    });
  }, [articles, tab, search, catFilter, dateFilter, minQuality]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const totalLikes = useMemo(() => articles.reduce((s, a) => s + Number(a.likes_count || 0), 0), [articles]);
  const totalShares = useMemo(() => articles.reduce((s, a) => s + Number(a.shares_count || 0), 0), [articles]);

  const [pendingImages, setPendingImages] = useState(new Set());
  const replaceImages = async ids => {
    if (pendingImages.size) return;
    setPendingImages(new Set(ids));
    let failed = 0;
    let reason = '';
    for (const id of ids) {
      try { await onReplaceImage(id); }
      catch (err) { failed++; reason = err.message; }
      finally { setPendingImages(prev => { const next = new Set(prev); next.delete(id); return next; }); }
    }
    notify(failed ? failed + ' image request(s) failed. ' + reason : 'Images updated.');
  };

  const notify = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b-2 border-[#C9A227]">
        <div>
          <span className="vd-label-sc block">Editorial Desk</span>
          <h1 className="font-editorial text-2xl font-bold">Articles &amp; moderation</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="desk-totals h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--vd-surface)] px-3.5 flex items-center gap-3 text-xs font-semibold tabular-nums">
            <span>Total Likes: <strong className="text-[#7A1F2B] dark:text-rose-400">{totalLikes}</strong></span>
            <span className="opacity-40">|</span>
            <span>Total Shares: <strong className="text-[#C9A227]">{totalShares}</strong></span>
            <span className="opacity-40">|</span>
            <span>Comments: <strong>{comments.length}</strong></span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-10 items-center gap-2 rounded-[8px] border border-[var(--divider)] bg-[var(--vd-surface)] px-4 text-xs font-semibold cursor-pointer hover:border-[#C9A227]"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#C9A227]" /> Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-[8px] border border-[#C9A227] bg-[#C9A227]/12 px-4 py-2.5 text-xs font-semibold">
          {notice}
        </div>
      )}

      {/* Status + Comments Tabs */}
      <div className="desk-tabs flex flex-wrap gap-2 border-b border-[var(--divider)] pb-3">
        {TABS.map((t) => {
          const count = t.id === 'COMMENTS' ? comments.length : articles.filter((a) => a.status === t.id).length;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              aria-pressed={active}
              type="button"
              onClick={() => {
                setTab(t.id);
                setPage(1);
                setSelected(new Set());
              }}
              className={`h-10 cursor-pointer rounded-[8px] px-4 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#14213D] text-[#C9A227] border border-[#C9A227]'
                  : 'bg-[var(--vd-surface)] border border-[var(--divider)] hover:border-[#C9A227]'
              }`}
            >
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      {tab === 'COMMENTS' ? (
        <div className="vd-card divide-y divide-[var(--divider)]">
          {comments.length === 0 ? (
            <p className="p-8 text-center text-xs text-[var(--text-muted)]">No reader comments yet.</p>
          ) : (
            comments.map((cm) => (
              <div key={cm.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{cm.author_name || 'Reader'}</span>
                    <span className={`px-2 py-0.5 rounded-[4px] text-[10px] font-semibold ${cm.is_hidden ? 'bg-[#7A1F2B]/15 text-[#7A1F2B] dark:text-rose-300' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'}`}>
                      {cm.is_hidden ? 'Hidden' : 'Visible'}
                    </span>
                  </div>
                  <p className="text-[var(--text-secondary)]">{cm.content}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleCommentVisibility?.(cm.id, cm.is_hidden)}
                    className="h-9 rounded-[8px] border border-[var(--divider)] px-3 font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[#C9A227]"
                  >
                    {cm.is_hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {cm.is_hidden ? 'Show' : 'Hide'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteComment?.(cm.id)}
                    className="h-9 rounded-[8px] bg-[#7A1F2B]/15 text-[#7A1F2B] dark:text-rose-300 px-3 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          <div className="vd-card p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#C9A227] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title, citation, slug, or code…"
                className="h-10 w-full rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] pl-9 pr-3 text-xs outline-none focus:border-[#C9A227]"
              />
            </div>

            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] px-3 text-xs">
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <select value={minQuality} onChange={(e) => setMinQuality(Number(e.target.value))} className="h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] px-3 text-xs">
              <option value={0}>Any Quality</option>
              <option value={7.5}>Quality ≥ 7.5</option>
              <option value={8.5}>Quality ≥ 8.5</option>
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="Filter articles by date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] px-3 text-xs"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter('');
                    setPage(1);
                  }}
                  className="h-10 px-2.5 rounded-[8px] border border-[var(--divider)] text-xs font-semibold cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {(tab === 'IN_REVIEW' || tab === 'ARCHIVED') && filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#C9A227]/60 bg-[#C9A227]/10 px-4 py-2.5 text-xs">
              <span className="font-semibold">
                {filtered.length} {tab === 'ARCHIVED' ? 'archived' : 'held'} ruling(s) {tab === 'ARCHIVED' ? 'ready to publish' : 'awaiting review'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {selected.size > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onBatchPublish?.(Array.from(selected));
                      setSelected(new Set());
                    }}
                    className="rounded-[8px] bg-[#14213D] text-[#C9A227] border border-[#C9A227] px-3.5 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Publish Selected ({selected.size})
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await onBatchPublish?.(filtered.map((a) => a.id));
                    setSelected(new Set());
                  }}
                  className="rounded-[8px] bg-[#C9A227] text-[#14213D] px-3.5 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {tab === 'ARCHIVED' ? `Publish All Archived (${filtered.length})` : `Publish All Held (${filtered.length})`}
                </button>
              </div>
            </div>
          )}

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-[#C9A227] bg-[#C9A227]/12 px-4 py-2.5 text-xs">
              <span className="font-bold">{selected.size} selected</span>
              {(tab === 'IN_REVIEW' || tab === 'READY' || tab === 'DRAFT' || tab === 'ARCHIVED') && (
                <button
                  type="button"
                  onClick={async () => {
                    await onBatchPublish?.(Array.from(selected));
                    setSelected(new Set());
                  }}
                  className="rounded-[8px] bg-[#C9A227] text-[#14213D] px-3 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Publish selected
                </button>
              )}
              <button type="button" onClick={async () => {
                if (!window.confirm('Archive selected articles?')) return;
                for (const id of selected) await onToggleStatus(id, 'ARCHIVED');
                setSelected(new Set());
              }} className="rounded-[8px] bg-[var(--vd-surface)] border border-[var(--divider)] px-3 py-1.5 font-semibold cursor-pointer">
                Archive selected
              </button>
              <button type="button" disabled={pendingImages.size > 0} onClick={() => replaceImages([...selected])} className="rounded-[8px] bg-[var(--vd-surface)] border border-[var(--divider)] px-3 py-1.5 font-semibold cursor-pointer">
                Re-run image
              </button>
            </div>
          )}

          <div className="vd-card overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--divider)] text-left text-[var(--text-muted)]">
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={visible.length > 0 && visible.every((a) => selected.has(a.id))}
                      onChange={(e) => setSelected(e.target.checked ? new Set(visible.map((a) => a.id)) : new Set())}
                    />
                  </th>
                  <th className="p-3">Title &amp; Code</th>
                  <th className="p-3">Court / Category</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Quality</th>
                  <th className="p-3 text-right">Likes / Shares</th>
                  <th className="p-3">Published (IST)</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--divider)]">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-[var(--text-muted)]">No articles in this tab.</td>
                  </tr>
                ) : (
                  visible.map((a) => {
                    const flags = tab === 'IN_REVIEW' ? getLegalSensitivityFlags(a) : [];
                    return (
                      <tr key={a.id} className="hover:bg-[#C9A227]/5">
                        <td className="p-3">
                          <input
                            type="checkbox"
                            aria-label={"Select " + a.title}
                            checked={selected.has(a.id)}
                            onChange={() => {
                              const next = new Set(selected);
                              if (next.has(a.id)) next.delete(a.id);
                              else next.add(a.id);
                              setSelected(next);
                            }}
                          />
                        </td>
                        <td className="p-3 max-w-[300px]">
                          <p className="font-semibold truncate">{a.title}</p>
                          <p className="text-[11px] font-mono text-[var(--text-muted)]">
                            {a.article_code || `VD-${a.id}`} · {a.citation || a.slug}
                          </p>
                          {flags.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {flags.map((f) => (
                                <span key={f} className="px-2 py-0.5 rounded-[4px] bg-[#7A1F2B] text-[#FBF8F1] text-[10px] font-bold">
                                  {f}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <CourtCategory article={a} />
                        <td className="p-3">
                          <button
                            type="button"
                            data-state={a.status}
                            onClick={() => onToggleStatus?.(a.id, a.status === 'PUBLISHED' ? 'IN_REVIEW' : 'PUBLISHED')}
                            className="rounded-[4px] bg-[#14213D] text-[#C9A227] px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                          >
                            {a.status}
                          </button>
                        </td>
                        <td className="p-3 text-right font-semibold tabular-nums">{a.score ?? '—'}</td>
                        <td className="p-3 text-right tabular-nums">{a.likes_count ?? 0} / {a.shares_count ?? 0}</td>
                        <td className="p-3 text-[var(--text-muted)]">{formatVerdictDate(a)}</td>
                        <td className="p-3">
                          <div className="flex items-center justify-end gap-1">
                            <button type="button" title="Preview" onClick={() => onPreviewArticle?.(a)} className="p-1.5 rounded-[8px] hover:bg-[#C9A227]/15 cursor-pointer">
                              <Eye className="w-4 h-4 text-[#C9A227]" />
                            </button>
                            {(tab === 'IN_REVIEW' || tab === 'READY' || tab === 'DRAFT' || tab === 'ARCHIVED') && (
                              <button type="button" onClick={() => onPublishArticle?.(a.id)} className="inline-flex items-center gap-1 rounded-[8px] bg-[#14213D] text-[#C9A227] px-2.5 py-1 text-[11px] font-bold cursor-pointer">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Publish
                              </button>
                            )}
                            {tab === 'IN_REVIEW' && (
                              <button type="button" onClick={() => onToggleStatus(a.id, 'REJECTED')} className="inline-flex items-center gap-1 rounded-[8px] bg-[#7A1F2B] text-[#FBF8F1] px-2.5 py-1 text-[11px] font-semibold cursor-pointer">
                                <XCircle className="w-3.5 h-3.5" /> Reject
                              </button>
                            )}
                            <button
                              type="button"
                              title={pinnedId === a.id ? 'Pinned to homepage (click to unpin)' : 'Pin to homepage lead'}
                              disabled={a.status !== 'PUBLISHED'}
                              onClick={() => onPin(a.id)}
                              className={`p-1.5 rounded-[8px] cursor-pointer transition-colors ${
                                pinnedId === a.id
                                  ? 'bg-[#C9A227]/20 text-[#C9A227] ring-1 ring-[#C9A227]/50'
                                  : 'hover:bg-[#C9A227]/15 text-[#C9A227]'
                              }`}
                            >
                              <Pin className={`w-4 h-4 ${pinnedId === a.id ? 'fill-current' : ''}`} />
                            </button>
                            <button type="button" title={pendingImages.has(a.id) ? 'Replacing image...' : 'Replace image'}
                              aria-busy={pendingImages.has(a.id)} disabled={pendingImages.size > 0}
                              onClick={() => replaceImages([a.id])} className="p-1.5 rounded-[8px] hover:bg-[#C9A227]/15 cursor-pointer">
                              {pendingImages.has(a.id) ? <RefreshCw className="w-4 h-4 animate-spin text-[#C9A227]" /> : <ImageIcon className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              title="Archive / Delete"
                              onClick={() => onDeleteArticle?.(a.id)}
                              className="p-1.5 rounded-[8px] hover:bg-[#7A1F2B]/15 text-[#7A1F2B] dark:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)] tabular-nums">
                Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} · Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)} className="h-9 px-3 rounded-[8px] border border-[var(--divider)] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)} className="h-9 px-3 rounded-[8px] border border-[var(--divider)] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
