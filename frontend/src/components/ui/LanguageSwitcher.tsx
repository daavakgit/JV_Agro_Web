'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Globe } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';

export function LanguageSwitcher({
  variant = 'admin',
  className,
}: {
  variant?: 'admin' | 'admin-immersive' | 'worker' | 'login';
  className?: string;
}) {
  const { lang, setLanguage, t } = useLanguage();
  const prefersReduced = useReducedMotion();

  const wrapperClass =
    variant === 'admin-immersive'
      ? 'bg-[#0B2B20]/55 border-white/20 text-white backdrop-blur-md'
      : variant === 'login'
      ? 'bg-[#052E24]/70 border-[#00C878]/35 text-white backdrop-blur-md'
      : variant === 'worker'
      ? 'bg-[#FFFEFA] border-[#E8E3D9] text-[#242923] shadow-sm'
      : 'bg-[#FFFEFA] border-[#DFDCD0] text-[#0B2B20] shadow-sm';

  const activePillClass =
    variant === 'admin-immersive' || variant === 'login'
      ? 'bg-[#C5A46D] text-[#0B2B20]'
      : variant === 'worker'
      ? 'bg-[#171A18] text-[#F5F3ED]'
      : 'bg-[#176B45] text-white';

  const inactiveTextClass =
    variant === 'admin-immersive' || variant === 'login'
      ? 'text-white/80 hover:text-white'
      : variant === 'worker'
      ? 'text-[#85877F] hover:text-[#242923]'
      : 'text-[#6A7870] hover:text-[#0B2B20]';

  const iconClass =
    variant === 'admin-immersive' || variant === 'login'
      ? 'text-[#F6E6C6]'
      : variant === 'worker'
      ? 'text-[#B08D57]'
      : 'text-[#176B45]';

  return (
    <div
      role="group"
      aria-label={t('common.switchLanguage')}
      className={cn(
        'inline-flex items-center gap-0.5 p-0.5 sm:p-1 rounded-xl border text-[10.5px] sm:text-[11px] font-semibold shrink-0',
        wrapperClass,
        className
      )}
    >
      <Globe className={cn('w-3.5 h-3.5 ml-1.5 mr-0.5 shrink-0 hidden sm:block', iconClass)} />
      {(['en', 'ta'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={active}
            className={cn(
              'relative px-2 sm:px-2.5 py-1 rounded-lg transition-colors duration-200 whitespace-nowrap leading-none',
              active ? 'font-bold' : inactiveTextClass
            )}
          >
            {active && (
              <motion.span
                layoutId={`jv-lang-pill-${variant}`}
                transition={{ duration: prefersReduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className={cn('absolute inset-0 rounded-lg', activePillClass)}
              />
            )}
            <span
              className={cn(
                'relative z-10',
                active
                  ? variant === 'admin-immersive' || variant === 'login'
                    ? 'text-[#0B2B20]'
                    : variant === 'worker'
                    ? 'text-[#F5F3ED]'
                    : 'text-white'
                  : ''
              )}
            >
              {code === 'en' ? 'EN' : 'தமிழ்'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

