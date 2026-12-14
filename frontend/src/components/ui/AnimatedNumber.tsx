'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

interface AnimatedNumberProps {
  value: number;
  formatter?: (val: number) => string;
  duration?: number;
  className?: string;
}

/**
 * Smoothly animates numeric values from 0 (or previous value) to target
 * while respecting prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  formatter = (v) => Math.round(v).toLocaleString('en-IN'),
  duration = 850,
  className,
}: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState<number>(
    prefersReduced ? safeTarget : 0
  );
  const previousRef = useRef<number>(prefersReduced ? safeTarget : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplayValue(safeTarget);
      previousRef.current = safeTarget;
      return;
    }

    const startVal = previousRef.current;
    const diff = safeTarget - startVal;
    if (diff === 0) {
      setDisplayValue(safeTarget);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Smooth easeOutExpo curve
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = startVal + diff * eased;
      setDisplayValue(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayValue(safeTarget);
        previousRef.current = safeTarget;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [safeTarget, duration, prefersReduced]);

  return <span className={className}>{formatter(displayValue)}</span>;
}

