'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/LanguageContext';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Inbox } from 'lucide-react';

export function WorkerCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-[#FFFEFA] rounded-2xl border border-[#E8E3D9] shadow-[0_6px_24px_-16px_rgba(23,26,24,0.18)]',
        className
      )}
    >
      {children}
    </div>
  );
}

export function WorkerPageHeading({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  const prefersReduced = useReducedMotion();
  const { t } = useLanguage();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 mb-6 border-b border-[#E8E3D9]"
    >
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="h-[1px] w-6 bg-[#B08D57]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B08D57]">
            {t('workerPortal.selfServiceBadge')}
          </span>
        </div>
        <h1 className="text-2xl sm:text-[26px] font-semibold text-[#242923] tracking-[-0.02em]">
          {title}
        </h1>
        {description && <p className="text-sm text-[#85877F] mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </motion.div>
  );
}

export type WorkerKpiTone = 'bronze' | 'charcoal' | 'stone' | 'alert';

export function WorkerKpiCard({
  title,
  value,
  numericValue,
  formatter,
  subtitle,
  icon: Icon,
  tone = 'bronze',
  delay = 0,
}: {
  title: string;
  value: string | number;
  numericValue?: number;
  formatter?: (val: number) => string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: WorkerKpiTone;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();
  const isAlert = tone === 'alert';
  const isBronze = tone === 'bronze';

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay: prefersReduced ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={prefersReduced ? undefined : { y: -2 }}
      className={cn(
        'group relative bg-[#FFFEFA] rounded-2xl border p-5 flex flex-col justify-between min-h-[136px] transition-all duration-300',
        'shadow-[0_4px_20px_-14px_rgba(23,26,24,0.16)] hover:shadow-[0_14px_30px_-16px_rgba(23,26,24,0.22)]',
        isAlert
          ? 'border-[#B08D57]/45 hover:border-[#B08D57]'
          : 'border-[#E8E3D9] hover:border-[#D8C29A]'
      )}
    >
      {/* Subtle bronze top hairline on primary bronze card only */}
      {isBronze && (
        <span
          aria-hidden="true"
          className="absolute inset-x-5 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#B08D57]/75 to-transparent"
        />
      )}

      <div className="flex items-start justify-between gap-3">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#85877F] leading-snug">
          {title}
        </p>
        <div
          className={cn(
            'w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors duration-250',
            isBronze
              ? 'bg-[#F5F3ED] border-[#D8C29A]/70 text-[#B08D57] group-hover:bg-[#B08D57] group-hover:text-[#FFFEFA] group-hover:border-[#B08D57]'
              : isAlert
              ? 'bg-[#FAF3EC] border-[#B08D57]/40 text-[#8F6532]'
              : 'bg-[#F5F3ED] border-[#E8E3D9] text-[#242923]/75 group-hover:border-[#D8C29A] group-hover:text-[#242923]'
          )}
        >
          <Icon className="w-4 h-4 stroke-[1.75]" />
        </div>
      </div>

      <div className="mt-4">
        <p
          className={cn(
            'text-[22px] sm:text-2xl font-semibold tracking-[-0.02em] tabular-nums leading-tight',
            isAlert ? 'text-[#7C4A22]' : 'text-[#242923]'
          )}
        >
          {numericValue !== undefined && formatter ? (
            <AnimatedNumber value={numericValue} formatter={formatter} duration={720} />
          ) : (
            value
          )}
        </p>
        {subtitle && (
          <p className="mt-1.5 text-[11px] text-[#85877F] leading-snug truncate">{subtitle}</p>
        )}
      </div>
    </motion.div>
  );
}

export function WorkerStatusBadge({ status }: { status?: string }) {
  const { t } = useLanguage();
  const s = (status || 'PENDING').toUpperCase();
  if (s === 'PAID' || s === 'SETTLED' || s === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#171A18]/[0.05] text-[#242923] border border-[#D8C29A] whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57]" />
        {s === 'PAID' ? t('common.paid') : s === 'SETTLED' ? t('common.settled') : t('common.active')}
      </span>
    );
  }
  if (s === 'PARTIAL') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FAF5EB] text-[#8F6E39] border border-[#D8C29A]/80 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#D8C29A]" />
        {t('common.partial')}
      </span>
    );
  }
  if (s === 'INACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F7ECEA] text-[#7D3A34] border border-[#E2C2BE] whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#9E4F47]" />
        {t('common.inactive')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F3ED] text-[#6B6457] border border-[#E8E3D9] whitespace-nowrap">
      <span className="w-1.5 h-1.5 rounded-full bg-[#85877F]" />
      {t('common.pending')}
    </span>
  );
}

export function WorkerSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading worker portal">
      <div className="h-36 rounded-2xl bg-[#EAE6DC] border border-[#E8E3D9]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-[136px] rounded-2xl bg-[#FFFEFA] border border-[#E8E3D9] p-5 flex flex-col justify-between"
          >
            <div className="flex justify-between items-center">
              <div className="h-2.5 w-24 rounded bg-[#E8E3D9]" />
              <div className="w-8 h-8 rounded-lg bg-[#F0ECE2]" />
            </div>
            <div className="space-y-2">
              <div className="h-6 w-28 rounded bg-[#E8E3D9]" />
              <div className="h-2.5 w-24 rounded bg-[#F0ECE2]" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-60 rounded-2xl bg-[#FFFEFA] border border-[#E8E3D9]" />
        <div className="h-60 rounded-2xl bg-[#FFFEFA] border border-[#E8E3D9]" />
      </div>
    </div>
  );
}

export function WorkerEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="p-10 text-center">
      <div className="w-11 h-11 mx-auto rounded-xl bg-[#F5F3ED] border border-[#E8E3D9] text-[#B08D57] flex items-center justify-center mb-3">
        <Inbox className="w-5 h-5 stroke-[1.6]" />
      </div>
      <h4 className="text-sm font-semibold text-[#242923]">{title}</h4>
      <p className="text-xs text-[#85877F] mt-1 max-w-sm mx-auto leading-relaxed">{description}</p>
    </div>
  );
}

export function WorkerTableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="p-6 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 rounded-lg bg-[#F0ECE2]" />
      ))}
    </div>
  );
}
