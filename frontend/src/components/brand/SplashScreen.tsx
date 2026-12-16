'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { ThreeTobaccoLeafCanvas } from './ThreeTobaccoLeafCanvas';

function FallbackTobaccoLeaf({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div className="relative flex items-center justify-center mb-4">
      <div
        aria-hidden="true"
        className="absolute w-48 h-48 rounded-full bg-[#D4AF5A]/20 blur-3xl pointer-events-none"
      />
      <motion.svg
        viewBox="0 0 180 240"
        className="w-36 h-48 sm:w-44 sm:h-56 drop-shadow-[0_18px_36px_rgba(212,175,90,0.35)]"
        animate={reducedMotion ? undefined : { rotateY: [0, 360], y: [0, -8, 0] }}
        transition={
          reducedMotion
            ? undefined
            : {
                rotateY: { duration: 3.6, repeat: Infinity, ease: 'linear' },
                y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
              }
        }
        style={{ transformStyle: 'preserve-3d' }}
      >
        <defs>
          <linearGradient id="jvSplashLeafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1B6E43" />
            <stop offset="48%" stopColor="#3CA868" />
            <stop offset="100%" stopColor="#D4AF5A" />
          </linearGradient>
        </defs>
        <path
          d="M90 14 C135 58, 162 118, 146 168 C134 202, 102 216, 90 220 C78 216, 46 202, 34 168 C18 118, 45 58, 90 14 Z"
          fill="url(#jvSplashLeafGrad)"
          stroke="#EED089"
          strokeWidth="2.5"
        />
        <path d="M90 24 L90 228" stroke="#F5DF9F" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M90 70 Q62 56 46 72 M90 70 Q118 56 134 72" stroke="#F5DF9F" strokeOpacity="0.65" strokeWidth="2" fill="none" />
        <path d="M90 108 Q54 90 38 110 M90 108 Q126 90 142 110" stroke="#F5DF9F" strokeOpacity="0.65" strokeWidth="2" fill="none" />
        <path d="M90 148 Q56 132 42 152 M90 148 Q124 132 138 152" stroke="#F5DF9F" strokeOpacity="0.6" strokeWidth="2" fill="none" />
      </motion.svg>
    </div>
  );
}

export function SplashScreen({
  onFinish,
}: {
  onFinish: () => void;
}) {
  const prefersReduced = !!useReducedMotion();
  const [webglFailed, setWebglFailed] = useState(false);
  const [exiting, setExiting] = useState(false);

  const handleWebGLError = useCallback(() => {
    setWebglFailed(true);
  }, []);

  const triggerExit = useCallback(() => {
    setExiting((prev) => {
      if (prev) return true;
      setTimeout(onFinish, prefersReduced ? 180 : 480);
      return true;
    });
  }, [onFinish, prefersReduced]);

  useEffect(() => {
    const durationMs = prefersReduced ? 1600 : 3600;
    const timer = window.setTimeout(triggerExit, durationMs);
    return () => window.clearTimeout(timer);
  }, [triggerExit, prefersReduced]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: exiting ? 0 : 1, scale: exiting ? 1.02 : 1 }}
      transition={{ duration: prefersReduced ? 0.2 : 0.48, ease: 'easeInOut' }}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-between overflow-hidden select-none bg-[#041D14]"
      role="dialog"
      aria-label="J&V Agro Industries Splash Intro"
    >
      {/* Deep Emerald Cinematic Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(23, 107, 69, 0.55) 0%, rgba(11, 43, 32, 0.92) 48%, rgba(4, 23, 16, 1) 100%)',
        }}
      />

      {/* Golden Radial Aura */}
      <motion.div
        aria-hidden="true"
        initial={prefersReduced ? false : { opacity: 0, scale: 0.7 }}
        animate={{ opacity: 0.65, scale: 1.05 }}
        transition={{ duration: 1.6, ease: 'easeOut' }}
        className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] sm:w-[560px] sm:h-[560px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(212, 175, 90, 0.22) 0%, rgba(16, 86, 55, 0.14) 55%, transparent 75%)',
        }}
      />

      {/* Three.js 3D Leaf + Gold Dust Particles (with lightweight fallback if WebGL unavailable) */}
      {!webglFailed ? (
        <ThreeTobaccoLeafCanvas
          reducedMotion={prefersReduced}
          onWebGLError={handleWebGLError}
        />
      ) : null}

      {/* Top Bar: Subtle Badge + Accessible Enter ERP / Skip Control */}
      <div className="relative z-20 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 flex items-center justify-between">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-[#C5A46D]/35 text-[11px] font-semibold tracking-wider uppercase text-[#F7E8C8]/90 backdrop-blur-md shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#D4AF5A]" />
          <span>Tobacco Agro ERP • 3D Welcome</span>
        </motion.div>

        <button
          type="button"
          onClick={triggerExit}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-[#F7E8C8] bg-[#0B2B20]/85 hover:bg-[#176B45]/95 border border-[#C5A46D]/50 hover:border-[#EED089] shadow-[0_8px_22px_-6px_rgba(0,0,0,0.55)] hover:scale-[1.03] active:scale-95 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#D4AF5A]"
        >
          <span>Enter ERP</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#D4AF5A]" />
        </button>
      </div>

      {/* Center Stage: Spacer for 3D Leaf + Crisp Golden Brand Reveal */}
      <div className="relative z-10 flex-1 w-full flex flex-col items-center justify-end pb-14 sm:pb-20 px-5 text-center pointer-events-none">
        {webglFailed && <FallbackTobaccoLeaf reducedMotion={prefersReduced} />}

        {/* Sweeping Golden Light Glint Overlay */}
        {!prefersReduced && (
          <motion.div
            aria-hidden="true"
            initial={{ x: '-120%', opacity: 0 }}
            animate={{ x: '130%', opacity: [0, 0.65, 0] }}
            transition={{ duration: 1.55, delay: 0.75, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-y-0 w-44 -skew-x-12 bg-gradient-to-r from-transparent via-[#F7E8C8]/20 to-transparent blur-xl"
          />
        )}

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 24, rotateX: 16, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
          transition={{ duration: 0.85, delay: prefersReduced ? 0.1 : 0.95, ease: [0.22, 1, 0.36, 1] }}
          style={{ perspective: 900 }}
          className="relative"
        >
          <h1
            className="jv-gradient-text text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-[0.18em] uppercase text-transparent bg-clip-text drop-shadow-[0_4px_26px_rgba(212,175,90,0.48)]"
            style={{
              backgroundImage:
                'linear-gradient(120deg, #C59B43 0%, #FFF4CE 35%, #E4BE67 65%, #9D7628 100%)',
            }}
          >
            J&amp;V AGRO INDUSTRIES
          </h1>

          {/* Refined Gold Hairline Divider */}
          <motion.div
            initial={prefersReduced ? false : { scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.65, delay: prefersReduced ? 0.15 : 1.35, ease: 'easeOut' }}
            className="mx-auto mt-3.5 mb-3 h-[1.5px] w-48 sm:w-72 origin-center bg-gradient-to-r from-transparent via-[#E6C574] to-transparent"
          />
        </motion.div>

        <motion.p
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: prefersReduced ? 0.2 : 1.65, ease: 'easeOut' }}
          className="text-sm sm:text-lg font-medium tracking-[0.26em] uppercase text-[#F7E8C8]/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]"
        >
          &ldquo;From Farm to Future&rdquo;
        </motion.p>

        <motion.p
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: prefersReduced ? 0.25 : 1.95, ease: 'easeOut' }}
          className="mt-2.5 text-[11px] sm:text-xs font-medium tracking-[0.2em] uppercase text-[#9AD3B3]/80"
        >
          Procurement • Inventory • Workforce • Processing • Sales
        </motion.p>
      </div>

      {/* Subtle Progress Beam */}
      <div className="relative z-20 w-full max-w-xs mx-auto px-6 pb-8">
        <div className="h-[2px] w-full rounded-full bg-white/10 overflow-hidden">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: prefersReduced ? 1.5 : 3.5, ease: 'linear' }}
            className="h-full w-full origin-left bg-gradient-to-r from-[#176B45] via-[#E6C574] to-[#FFF1C2]"
          />
        </div>
      </div>
    </motion.div>
  );
}

