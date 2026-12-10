import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

export default function CategoriesPage({ initialCategories = [] }) {
  const [cats, setCats] = useState(() =>
    (initialCategories.length ? initialCategories : ['Supreme Court', 'High Courts', 'Constitutional Law', 'Criminal Justice', 'New Laws', 'Know Your Rights']).map((name, i) => ({
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      isDefault: i === 0,
      dailyShare: Math.max(10, Math.round(100 / Math.max(1, initialCategories.length || 6))),
    }))
  );
  const [newName, setNewName] = useState('');

  const addCat = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCats((prev) => [...prev, { name: newName.trim(), slug: newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'), isDefault: false, dailyShare: 10 }]);
    setNewName('');
  };

  return (
    <div className="space-y-5">
      <div className="pb-2 border-b-2 border-[#C9A227]">
        <span className="vd-label-sc block">Taxonomy</span>
        <h1 className="font-editorial text-2xl font-bold">Categories &amp; Tags</h1>
      </div>

      <form onSubmit={addCat} className="vd-card p-4 flex flex-wrap gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New legal practice category…"
          className="h-10 flex-1 min-w-[200px] rounded-[8px] border border-[var(--divider)] bg-[var(--input-bg)] px-3 text-xs outline-none"
        />
        <button type="submit" className="h-10 rounded-[8px] bg-[#14213D] text-[#C9A227] px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add Category
        </button>
      </form>

      <div className="vd-card divide-y divide-[var(--divider)] text-xs">
        {cats.map((c, idx) => (
          <div key={c.slug + idx} className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm">{c.name}</p>
              <p className="text-[var(--text-muted)] font-mono">/{c.slug} · Daily share: {c.dailyShare}%</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCats((prev) => prev.map((x, i) => ({ ...x, isDefault: i === idx })))}
                className={`h-8 px-3 rounded-[8px] font-semibold cursor-pointer ${c.isDefault ? 'bg-[#14213D] text-[#C9A227]' : 'border border-[var(--divider)]'}`}
              >
                {c.isDefault ? 'Default' : 'Set Default'}
              </button>
              {!c.isDefault && (
                <button type="button" onClick={() => setCats((prev) => prev.filter((_, i) => i !== idx))} className="p-1.5 rounded-[8px] text-[#7A1F2B] hover:bg-[#7A1F2B]/10 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
