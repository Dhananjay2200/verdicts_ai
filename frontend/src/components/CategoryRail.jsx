import React from 'react';
import { RAIL_CATEGORIES } from '../data/sampleVerdicts';

export const DESK_FILTERS = [
  'Supreme Court',
  'High Courts',
  'New laws & amendments',
  'Explainers',
  'Landmark judgments',
  'Know your rights',
];

export default function CategoryRail({
  activeCategory = 'All',
  onSelectCategory,
  activeDesk = '',
  onSelectDesk,
}) {
  return (
    <div className="hidden md:flex items-center justify-between gap-4 py-2 border-b border-[var(--divider)] overflow-x-auto">
      <div
        role="tablist"
        aria-label="Legal Practice Categories"
        className="inline-flex flex-wrap items-center gap-1.5"
      >
        {RAIL_CATEGORIES.map((cat) => {
          const isActive = !activeDesk && activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                onSelectDesk?.('');
                onSelectCategory?.(cat);
              }}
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

        {onSelectDesk && (
          <>
            <span aria-hidden="true" className="h-4 w-px bg-[var(--divider)] mx-1" />
            {DESK_FILTERS.map((label) => {
              const isActive = activeDesk === label;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    onSelectCategory?.('All');
                    onSelectDesk(isActive ? '' : label);
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? 'border-[#C9A227] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
