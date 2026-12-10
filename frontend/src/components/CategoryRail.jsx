import React from 'react';
import { RAIL_CATEGORIES } from '../data/sampleVerdicts';

export default function CategoryRail({ activeCategory = 'All', onSelectCategory }) {
  return (
    <div className="hidden md:flex items-center justify-between gap-4 py-2 border-b border-[var(--divider)]">
      <div
        role="tablist"
        aria-label="Legal Practice Categories"
        className="inline-flex flex-wrap items-center gap-1.5"
      >
        {RAIL_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(cat)}
              className={`min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer border-b-2 ${
                isActive
                  ? 'border-[#C9A227] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>
    </div>
  );
}
