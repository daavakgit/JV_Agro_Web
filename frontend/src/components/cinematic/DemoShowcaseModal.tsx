'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Leaf,
  Settings,
  Users,
  Package,
  TrendingUp,
  IndianRupee,
  X,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

const DEMO_SLIDES = [
  {
    step: '01',
    title: 'Farmer Procurement',
    headline: 'Separate Leaf Cost from Truck, Labour & Overheads',
    points: [
      'Register village farmers with contact & village details',
      'Track tobacco weight, rate per unit, truck rent & labour cost separately',
      'Manage partial advances & pay remaining farmer balance due anytime',
    ],
    icon: Leaf,
  },
  {
    step: '02',
    title: 'Tobacco Processing',
    headline: '6-Stage Worker Salary Calculation — Zero Batch Clutter',
    points: [
      'Urikkaradhu → Perikkaradhu → Pudi Katra → Karupatti → Ambram → Muttai Kattudhal',
      'Log stage worker salaries directly and sync with daily attendance',
      'Prevent duplicate payouts once work logs are settled',
    ],
    icon: Settings,
  },
  {
    step: '03',
    title: 'Workforce & Weekly Salary',
    headline: 'Simple Worker Portal & Fair Weekly Advances',
    points: [
      'Support Male Piece-Rate and Female Daily-Wage workers effortlessly',
      'Admin chooses how much advance to deduct each week (never auto-wiped)',
      'Every worker gets a private self-service login to check logs & receipts',
    ],
    icon: Users,
  },
  {
    step: '04',
    title: 'Inventory & Muttai Wholesale Sales',
    headline: 'Individual Muttai Weighing & Live P&L Accounting',
    points: [
      'Weigh each muttai (decimals supported) with automatic per-KG calculation',
      'Generate printable J&V Agro commercial invoices in seconds',
      'Track full/partial customer payments alongside live dashboard analytics',
    ],
    icon: TrendingUp,
  },
];

export function DemoShowcaseModal({
  isOpen,
  onClose,
  dashboardHref,
}: {
  isOpen: boolean;
  onClose: () => void;
  dashboardHref: string;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = DEMO_SLIDES[activeIdx];
  const Icon = current.icon;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          className="fixed inset-0 z-[100] bg-[#052E24]/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-3xl bg-[#0B291E] border border-[#00C878]/35 text-[#F4F7F5] shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#052E24]">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#8BEA38] animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-widest text-[#8BEA38]">
                  J&amp;V Agro Platform Walkthrough
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
                aria-label="Close Demo"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6 overflow-y-auto overscroll-contain">
              {/* Step selector pills */}
              <div className="grid grid-cols-4 gap-2">
                {DEMO_SLIDES.map((s, idx) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`py-2 px-3 rounded-xl text-left text-xs font-semibold border transition-all ${
                      idx === activeIdx
                        ? 'bg-[#00C878]/20 border-[#8BEA38] text-white'
                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <span className="block text-[10px] font-mono text-[#8BEA38]">{s.step}</span>
                    <span className="truncate block">{s.title.split(' ')[0]}</span>
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={current.step}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.22 }}
                  className="p-5 sm:p-6 rounded-2xl bg-[#12372A]/85 border border-white/10 space-y-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00C878] to-[#087F8C] flex items-center justify-center shadow-lg">
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-widest text-[#8BEA38]">
                        Stage {current.step} — {current.title}
                      </p>
                      <h3 className="text-lg sm:text-xl font-bold text-white">{current.headline}</h3>
                    </div>
                  </div>

                  <ul className="space-y-2.5 pt-1">
                    {current.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5 text-sm text-[#D6E8DC]">
                        <CheckCircle2 className="w-4 h-4 text-[#8BEA38] shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </AnimatePresence>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeIdx === 0}
                    onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                    className="px-4 py-2 rounded-full text-xs font-semibold border border-white/20 text-white/80 hover:bg-white/10 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIdx((i) => (i + 1) % DEMO_SLIDES.length)
                    }
                    className="px-4 py-2 rounded-full text-xs font-semibold border border-[#00C878]/50 text-[#8BEA38] hover:bg-[#00C878]/15"
                  >
                    Next Feature →
                  </button>
                </div>

                <Link
                  href={dashboardHref}
                  onClick={onClose}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold text-[#052E24] bg-gradient-to-r from-[#8BEA38] to-[#00C878] shadow-[0_8px_24px_rgba(0,200,120,0.35)]"
                >
                  <span>Access Live ERP</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

