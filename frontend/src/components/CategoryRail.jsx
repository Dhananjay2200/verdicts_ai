import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { RAIL_CATEGORIES } from '../data/sampleVerdicts';

export default function CategoryRail({ activeCategory = 'All', onSelectCategory }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="hidden md:flex items-center justify-between gap-4 py-2">
      <div
        role="tablist"
        aria-label="Legal Practice Categories"
        className="inline-flex items-center gap-1.5 p-1.5 rounded-full spatial-glass"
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
              className={`relative px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : 'category-rail-pill'}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className="absolute inset-0 rounded-full spatial-glass-elevated border border-[var(--accent-brass)]/45 -z-10"
                />
              )}
              <span className="relative z-10">{cat}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
