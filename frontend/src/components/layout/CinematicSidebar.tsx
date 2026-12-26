'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ChevronRight, ChevronsLeft, X, Sprout } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/LanguageContext';
import { BrandLogo } from '@/components/brand/BrandLogo';

export interface SidebarNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  adminOnly?: boolean;
}

interface CinematicSidebarProps {
  items: SidebarNavItem[];
  pathname: string;
  sidebarOpen: boolean;
  onCloseMobile: () => void;
}

/**
 * Miniature animated tractor for the bottom sidebar agriculture card.
 */
function MiniSidebarTractor() {
  return (
    <motion.div
      animate={{ x: [-4, 5, -4], y: [0, -0.8, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      className="relative w-16 h-11 shrink-0 select-none pointer-events-none"
      aria-hidden="true"
    >
      <svg viewBox="0 0 110 74" fill="none" className="w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]">
        {/* Soft headlight beam */}
        <path d="M84 36L108 26L108 54L84 44Z" fill="url(#miniBeam)" opacity="0.55" />
        {/* Cab */}
        <path d="M40 16H64L69 34H36L40 16Z" fill="#0B3B24" stroke="#8BEA38" strokeWidth="1.4" />
        <rect x="42" y="19" width="18" height="12" rx="2" fill="#BCEAD5" fillOpacity="0.35" />
        {/* Engine hood */}
        <path d="M62 31H84L86 44H60V31Z" fill="url(#miniGreen)" stroke="#6DF57D" strokeWidth="0.9" />
        <rect x="67" y="34" width="12" height="4" rx="1" fill="#052E24" opacity="0.6" />
        {/* Exhaust pipe */}
        <rect x="74" y="18" width="2.8" height="13" rx="1.2" fill="#20382B" />
        {/* Rear fender */}
        <path d="M23 36C27 29 44 29 49 38L52 47H22L23 36Z" fill="#0E5A35" />
        {/* Rear Wheel */}
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
          style={{ originX: '37px', originY: '51px' }}
        >
          <circle cx="37" cy="51" r="14" fill="#18221D" stroke="#090F0C" strokeWidth="2.5" />
          <circle cx="37" cy="51" r="8" fill="#D4A84B" />
          <circle cx="37" cy="51" r="3.2" fill="#0E3823" />
          <line x1="37" y1="43" x2="37" y2="59" stroke="#0E3823" strokeWidth="1.5" />
          <line x1="29" y1="51" x2="45" y2="51" stroke="#0E3823" strokeWidth="1.5" />
        </motion.g>
        {/* Front Wheel */}
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          style={{ originX: '79px', originY: '54px' }}
        >
          <circle cx="79" cy="54" r="9" fill="#18221D" stroke="#090F0C" strokeWidth="2" />
          <circle cx="79" cy="54" r="5" fill="#D4A84B" />
          <circle cx="79" cy="54" r="2" fill="#0E3823" />
        </motion.g>
        <defs>
          <linearGradient id="miniBeam" x1="84" y1="40" x2="108" y2="40" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFF5B8" />
            <stop offset="1" stopColor="#FFF5B8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="miniGreen" x1="60" y1="31" x2="86" y2="44" gradientUnits="userSpaceOnUse">
            <stop stopColor="#26C46A" />
            <stop offset="1" stopColor="#0E5A35" />
          </linearGradient>
        </defs>
      </svg>
    </motion.div>
  );
}

/**
 * Futuristic dark-forest glassmorphism ERP sidebar with neon emerald border glow,
 * Framer Motion active highlight indicator, ambient floating leaves, collapsible
 * desktop rail, and bottom sunrise agriculture tractor card.
 */
export function CinematicSidebar({
  items,
  pathname,
  sidebarOpen,
  onCloseMobile,
}: CinematicSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const prefersReduced = useReducedMotion();
  const { t } = useLanguage();

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const isCompact = isDesktop && collapsed;

  return (
    <motion.aside
      initial={false}
      animate={{
        width: isDesktop ? (collapsed ? 84 : 268) : 268,
      }}
      transition={{ duration: prefersReduced ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'fixed lg:sticky top-0 inset-y-0 left-0 z-50 lg:h-screen flex flex-col shrink-0 overflow-hidden select-none no-print',
        'bg-gradient-to-b from-[#0B2B20] via-[#09241B] to-[#061A13] text-white backdrop-blur-xl',
        'border-r border-[#C5A46D]/25 shadow-[6px_0_30px_-10px_rgba(7,31,23,0.45)] lg:rounded-r-[22px]',
        'transition-transform duration-300 ease-out lg:transition-none',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}
    >
      {/* Subtle executive emerald-gold right hairline accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 bottom-0 w-[1.5px] bg-gradient-to-b from-[#C5A46D]/45 via-[#176B45]/80 to-[#C5A46D]/35"
      />

      {/* Subtle ambient background depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -left-10 w-48 h-48 rounded-full bg-[#176B45]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 -left-10 w-48 h-48 rounded-full bg-[#C5A46D]/10 blur-3xl"
      />

      {/* Top Executive Brand Header */}
      <div className={cn('relative z-10 pt-3.5 pb-2.5', isCompact ? 'px-2.5' : 'px-3.5')}>
        <div
          className={cn(
            'relative rounded-2xl bg-gradient-to-br from-white/[0.08] via-white/[0.03] to-transparent border border-[#C5A46D]/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_8px_20px_rgba(0,0,0,0.22)] flex items-center transition-all',
            isCompact ? 'justify-center px-2 py-2.5' : 'justify-between px-3.5 py-2.5'
          )}
        >
          <Link
            href="/admin/dashboard"
            onClick={onCloseMobile}
            className="flex flex-col min-w-0 group"
            title="J&V Agro Industries Dashboard"
          >
            <BrandLogo variant="light" size="sm" iconOnly={isCompact} animated={!prefersReduced} />
            {!isCompact && (
              <span className="mt-1 pl-[42px] text-[9px] font-semibold tracking-[0.2em] uppercase text-[#C5A46D]">
                {t('brand.erp')}
              </span>
            )}
          </Link>

          {!isCompact && (
            <div className="flex items-center gap-2 shrink-0">
              {/* Subtle executive live dot */}
              <span className="relative flex h-2 w-2" title="ERP Live & Synced">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C5A46D] opacity-55" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#C5A46D]" />
              </span>

              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="relative z-10 flex-1 px-2.5 py-1.5 space-y-0.5 overflow-y-auto overflow-x-hidden overscroll-contain jv-sidebar-scroll">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={isCompact ? item.label : undefined}
              className="block relative group"
            >
              <motion.div
                whileHover={prefersReduced ? undefined : { x: isCompact ? 0 : 2 }}
                whileTap={prefersReduced ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.16 }}
                className={cn(
                  'relative flex items-center rounded-xl py-2 text-[13px] font-medium transition-colors duration-150',
                  isCompact ? 'justify-center px-2' : 'justify-between px-3',
                  isActive
                    ? 'text-white'
                    : 'text-[#E8EFE9]/80 hover:text-white hover:bg-white/[0.06]'
                )}
              >
                {/* Sliding Executive Rich Emerald Active Highlight */}
                {isActive && (
                  <motion.div
                    layoutId="jvErpSidebarActiveGlow"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#176B45] via-[#1B7B50] to-[#114A31] border border-[#C5A46D]/40 shadow-[0_6px_18px_rgba(11,43,32,0.45),inset_0_1px_1px_rgba(255,255,255,0.2)]"
                  >
                    <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-1 h-5 rounded-full bg-[#C5A46D] shadow-[0_0_8px_rgba(197,164,109,0.7)]" />
                  </motion.div>
                )}

                <div className={cn('relative z-10 flex items-center min-w-0', isCompact ? 'justify-center' : 'gap-2.5')}>
                  <span
                    className={cn(
                      'inline-flex items-center justify-center shrink-0 transition-transform duration-200',
                      !isActive && 'group-hover:scale-105'
                    )}
                  >
                    <Icon
                      className={cn(
                        'w-4 h-4 transition-colors duration-200',
                        isActive
                          ? 'text-[#F6E6C6]'
                          : 'text-[#E8EFE9]/65 group-hover:text-[#C5A46D]'
                      )}
                    />
                  </span>

                  <AnimatePresence initial={false}>
                    {!isCompact && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        transition={{ duration: prefersReduced ? 0 : 0.2 }}
                        className={cn(
                          'truncate leading-tight whitespace-nowrap',
                          isActive ? 'font-semibold text-white' : 'font-medium'
                        )}
                      >
                        {item.label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>

                {!isCompact && isActive && (
                  <ChevronRight className="relative z-10 w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
                )}
              </motion.div>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Agriculture Card + Collapse Toggle */}
      <div className={cn('relative z-10 pb-3 pt-1.5 space-y-2.5', isCompact ? 'px-2.5' : 'px-3')}>
        {!isCompact ? (
          <div className="relative h-[86px] rounded-2xl overflow-hidden border border-[#C5A46D]/30 shadow-[0_10px_24px_rgba(0,0,0,0.42)] group">
            <img
              src="/images/hero-field-clean.jpg"
              alt="Sunlit tobacco farm field"
              className="w-full h-full object-cover object-[70%_62%] scale-105 group-hover:scale-110 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B2B20]/90 via-[#0B2B20]/45 to-transparent" />
            <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#0B2B20]/80 to-transparent" />

            <div className="relative z-10 h-full px-3 py-2 flex items-end justify-between">
              <div className="self-center pr-1">
                <p className="font-script text-[18px] leading-[1.05] text-[#F7F5EE] drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                  Growing
                  <br />
                  Together...
                </p>
              </div>
              <MiniSidebarTractor />
            </div>
          </div>
        ) : (
          <div
            className="mx-auto w-10 h-10 rounded-xl bg-gradient-to-br from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/35 flex items-center justify-center shadow-sm"
            title="Growing Together — J&V Agro Industries"
          >
            <Sprout className="w-4 h-4 text-[#C5A46D]" />
          </div>
        )}

        {/* Desktop Smooth Collapse / Expand Circular Button */}
        <div className="hidden lg:flex justify-center">
          <motion.button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            whileHover={prefersReduced ? undefined : { scale: 1.06 }}
            whileTap={prefersReduced ? undefined : { scale: 0.94 }}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-8 h-8 rounded-full bg-[#10382A] hover:bg-[#176B45] border border-[#C5A46D]/45 text-[#F6E6C6] flex items-center justify-center shadow-md transition-colors"
          >
            <motion.span
              animate={{ rotate: collapsed ? 180 : 0 }}
              transition={{ duration: prefersReduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex"
            >
              <ChevronsLeft className="w-4 h-4" />
            </motion.span>
          </motion.button>
        </div>
      </div>
    </motion.aside>
  );
}

