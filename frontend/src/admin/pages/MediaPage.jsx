import React, { useState } from 'react';
import { Image as ImageIcon, RefreshCw, Sparkles, Search, CheckCircle2, Trash2 } from 'lucide-react';
import { getMediaLibrary } from '../api/adminMockService';

export default function MediaPage({ articles = [], onShowToast }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // all | stock | ai
  const items = getMediaLibrary(articles);

  const filtered = items.filter((item) => {
    const matchesQ = !query || item.title.toLowerCase().includes(query.toLowerCase());
    const matchesF = filter === 'all' || (filter === 'ai' ? item.aiGenerated : !item.aiGenerated);
    return matchesQ && matchesF;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: '#C9A227' }}>Media</p>
          <h1 className="text-2xl font-bold mt-1" style={{ fontFamily: 'var(--vd-font-display)', color: 'var(--vd-text)' }}>
            Editorial Media Library
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--vd-text-muted)' }}>
            Track hero images, stock attributions, and AI-generated illustrations across rulings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" style={{ color: 'var(--vd-text)' }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by ruling..."
              className="pl-8 pr-3 py-2 rounded-lg border text-xs outline-none w-52"
              style={{ background: 'var(--vd-surface)', borderColor: 'var(--vd-border)', color: 'var(--vd-text)' }}
            />
          </div>
          {['all', 'stock', 'ai'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3 py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer transition-colors"
              style={{
                background: filter === f ? '#14213D' : 'var(--vd-surface)',
                color: filter === f ? '#FBF8F1' : 'var(--vd-text-muted)',
                borderColor: filter === f ? '#14213D' : 'var(--vd-border)',
              }}
            >
              {f === 'ai' ? 'AI Generated' : f === 'stock' ? 'Editorial / Stock' : 'All Media'}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="vd-card p-10 text-center">
          <ImageIcon size={28} className="mx-auto mb-2 opacity-40" style={{ color: 'var(--vd-text-muted)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--vd-text)' }}>No media assets match your filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => (
            <div key={item.id} className="vd-card overflow-hidden flex flex-col">
              <div className="relative aspect-[16/10] bg-slate-900/10 overflow-hidden">
                <img
                  src={item.url}
                  alt={item.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <span
                  className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"
                  style={{
                    background: item.aiGenerated ? 'rgba(122,31,43,0.9)' : 'rgba(20,33,61,0.88)',
                    color: '#FBF8F1',
                  }}
                >
                  {item.aiGenerated ? <Sparkles size={10} /> : <CheckCircle2 size={10} />}
                  {item.aiGenerated ? 'AI Image' : 'Verified'}
                </span>
              </div>
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold line-clamp-2" style={{ color: 'var(--vd-text)' }}>{item.title}</p>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--vd-text-muted)' }}>
                    {item.source || 'Editorial Desk'} • {item.dimensions || '1200×675'}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--vd-border)' }}>
                  <button
                    onClick={() => onShowToast?.(`Replacement queued for "${item.title.slice(0, 32)}..."`)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer hover:underline"
                    style={{ color: '#C9A227' }}
                  >
                    <RefreshCw size={12} /> Replace
                  </button>
                  <button
                    onClick={() => onShowToast?.('Asset flagged for review')}
                    className="p-1.5 rounded hover:bg-red-500/10 cursor-pointer"
                    style={{ color: '#7A1F2B' }}
                    title="Flag asset"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
