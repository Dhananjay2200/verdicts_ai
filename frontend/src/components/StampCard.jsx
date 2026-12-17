import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion';

export default function StampCard({
  outcome = 'UPHELD',
  docket = 'DOCKET NO. 2026-SC-418',
  court = 'Apex Court of Record',
  onClick,
}) {
  const cardRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [10, -10]), { stiffness: 180, damping: 20 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-12, 12]), { stiffness: 180, damping: 20 });

  const handleMouseMove = (e) => {
    if (shouldReduceMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div className="relative flex items-center justify-center perspective-[1100px] py-4">
      {/* Subtle gold spotlight aura behind the stamp */}
      <div
        aria-hidden="true"
        className="absolute w-64 h-64 rounded-full blur-3xl opacity-30 pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(201,162,39,0.35), rgba(20,33,61,0.18), transparent 70%)' }}
      />

      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={onClick}
        initial={
          shouldReduceMotion
            ? { opacity: 1, scale: 1, y: 0, rotate: -4 }
            : { opacity: 0, scale: 2.1, y: -110, rotate: -14 }
        }
        animate={
          shouldReduceMotion
            ? { opacity: 1, scale: 1, y: 0, rotate: -4 }
            : { opacity: 1, scale: 1, y: [0, -7, 0], rotate: -4 }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0.2 }
            : {
                opacity: { duration: 0.25, delay: 0.18 },
                scale: { type: 'spring', stiffness: 420, damping: 22, mass: 1.35, delay: 0.18 },
                rotate: { type: 'spring', stiffness: 300, damping: 20, delay: 0.18 },
                y: {
                  delay: 0.85,
                  duration: 5.5,
                  repeat: Infinity,
                  ease: 'easeInOut',
                },
              }
        }
        style={shouldReduceMotion ? {} : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative w-72 sm:w-80 spatial-glass-elevated rounded-[26px] p-5 sm:p-6 cursor-pointer select-none"
      >
        <div className="flex items-center justify-between text-[10px] font-mono tracking-[0.18em] uppercase text-[var(--text-muted)] mb-4">
          <span>{docket}</span>
          <span className="w-2 h-2 rounded-full bg-[var(--accent-brass)]" />
        </div>

        {/* Heavy Signal-Red Verdict Stamp Seal */}
        <div className="border-2 border-[var(--accent-red)] rounded-xl px-3 py-3.5 text-center bg-[var(--accent-red)]/[0.08] shadow-[inset_0_0_24px_rgba(229,72,77,0.12)] overflow-hidden">
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-red)] mb-1.5">
            Featured article
          </div>
          <div className="font-editorial text-2xl sm:text-[28px] font-bold tracking-[0.04em] text-[var(--accent-red)] uppercase leading-none">
            {outcome}
          </div>
          <div className="mt-2 pt-2 border-t border-[var(--accent-red)]/30 text-[11px] font-medium text-[var(--text-secondary)] whitespace-normal break-words">
            {court}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>Article details</span>
          <span className="text-[var(--accent-brass)] font-semibold">Inspect →</span>
        </div>
      </motion.div>
    </div>
  );
}
