import React from 'react';
import { Image as ImageIcon } from 'lucide-react';


export default function MediaPage({ articles = [] }) {
  const counts = new Map();
  const items = articles.filter(a => a.primary_image_url).map(a => {
    const key = a.primary_image_url.split('?')[0];
    counts.set(key, (counts.get(key) || 0) + 1);
    return {...a, key, url:a.primary_image_url};
  });

  if (items.length === 0) {
    return (
      <div className="vd-card p-10 text-center">
        <ImageIcon size={28} className="mx-auto mb-2 opacity-40" style={{ color: 'var(--vd-text-muted)' }} />
        <p className="text-sm font-semibold" style={{ color: 'var(--vd-text)' }}>No media images available</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {items.map((item) => (
        <div key={item.id} className="vd-card overflow-hidden">
          <p className="p-3 text-sm">{item.title} ({counts.get(item.key)} uses)</p>
          <div className="aspect-[16/10] bg-slate-900/10 overflow-hidden">
            <img
              src={item.url}
              alt={item.title || 'Editorial media'}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        </div>
      ))}
    </div>
  );
}
