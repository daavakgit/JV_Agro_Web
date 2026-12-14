'use client';

import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { X, AlertCircle, CheckCircle2, Loader2, Inbox, ChevronLeft, ChevronRight } from 'lucide-react';

// ==========================================
// BUTTON
// ==========================================
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  disabled,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-[#176B45] text-white hover:bg-[#0B2B20] border border-transparent shadow-[0_2px_10px_rgba(23,107,69,0.22)] hover:shadow-[0_4px_14px_rgba(11,43,32,0.26)]',
    secondary:
      'bg-[#F7F5EE] text-[#26342D] hover:bg-[#EDE9DC] border border-[#DFDCD0]',
    outline:
      'bg-white text-[#176B45] border border-[#176B45]/25 hover:bg-[#E8EFE9]/60 hover:border-[#176B45]/45',
    ghost:
      'bg-transparent text-[#26342D] hover:bg-[#F7F5EE] border border-transparent',
    danger:
      'bg-red-600 text-white hover:bg-red-700 border border-transparent shadow-sm',
    gold:
      'bg-[#C5A46D] text-[#0B2B20] font-semibold hover:bg-[#B49158] border border-transparent shadow-[0_2px_10px_rgba(197,164,109,0.28)]',
  };

  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs rounded-xl gap-1.5',
    md: 'px-4 py-2 text-sm rounded-xl gap-2',
    lg: 'px-5 py-2.5 text-base rounded-xl gap-2',
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-200 active:scale-[0.985] focus:outline-none focus:ring-2 focus:ring-[#176B45]/30 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

// ==========================================
// CARD
// ==========================================
export function Card({
  children,
  className,
  glass = false,
}: {
  children: React.ReactNode;
  className?: string;
  glass?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl transition-shadow duration-200',
        glass
          ? 'bg-gradient-to-br from-white/95 via-[#FAFBF8]/95 to-[#F3F5EE]/95 backdrop-blur-md border border-white/80 shadow-[0_18px_42px_-14px_rgba(4,20,14,0.45)]'
          : 'bg-white border border-[#E4E7DF] shadow-[0_2px_14px_-4px_rgba(11,43,32,0.06)]',
        className
      )}
    >
      {children}
    </div>
  );
}

// ==========================================
// STAT CARD
// ==========================================
export function StatCard({
  title,
  value,
  numericValue,
  formatter,
  subtitle,
  icon: Icon,
  accent = 'green',
  variant = 'default',
  showSparkline = false,
  glass = false,
}: {
  title: string;
  value: string | number;
  numericValue?: number;
  formatter?: (val: number) => string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: 'green' | 'gold' | 'dark' | 'red' | 'neutral';
  variant?: 'default' | 'emerald' | 'deep-emerald' | 'gold';
  showSparkline?: boolean;
  glass?: boolean;
}) {
  const isHeroDark = variant === 'emerald' || variant === 'deep-emerald' || variant === 'gold';

  const heroSurface = {
    default: glass
      ? 'bg-gradient-to-br from-white/95 via-[#FAFBF8]/95 to-[#F2F4EC]/95 backdrop-blur-md border-white/80 shadow-[0_14px_34px_-12px_rgba(4,20,14,0.42)] hover:-translate-y-0.5'
      : 'bg-white border-[#E4E7DF] hover:border-[#176B45]/30 hover:-translate-y-0.5',
    emerald:
      'bg-gradient-to-br from-[#176B45]/95 via-[#124A35]/95 to-[#0B2B20]/95 backdrop-blur-md border-[#3CA875]/45 text-white shadow-[0_14px_32px_-10px_rgba(4,20,14,0.5)] hover:-translate-y-0.5',
    'deep-emerald':
      'bg-gradient-to-br from-[#124A35]/95 via-[#0E3A29]/95 to-[#082218]/95 backdrop-blur-md border-[#2D8B62]/45 text-white shadow-[0_14px_32px_-10px_rgba(4,20,14,0.52)] hover:-translate-y-0.5',
    gold:
      'bg-gradient-to-br from-[#9D8047]/95 via-[#7B6131]/95 to-[#433318]/95 backdrop-blur-md border-[#C5A46D]/55 text-white shadow-[0_14px_32px_-10px_rgba(45,32,12,0.5)] hover:-translate-y-0.5',
  };

  const iconBg = isHeroDark
    ? {
        green: 'bg-white/15 text-[#E8EFE9] ring-1 ring-white/30',
        gold: 'bg-[#C5A46D]/25 text-[#F7E8C8] ring-1 ring-[#C5A46D]/50',
        dark: 'bg-white/15 text-white ring-1 ring-white/30',
        red: 'bg-red-500/25 text-red-100 ring-1 ring-red-300/35',
        neutral: 'bg-white/12 text-white/90 ring-1 ring-white/25',
      }
    : {
        green: 'bg-[#E8EFE9] text-[#176B45] ring-1 ring-[#176B45]/15',
        gold: 'bg-[#C5A46D]/18 text-[#8E6C32] ring-1 ring-[#C5A46D]/35',
        dark: 'bg-[#0B2B20] text-[#C5A46D] shadow-sm',
        red: 'bg-red-50 text-red-700 ring-1 ring-red-200/70',
        neutral: 'bg-[#F7F5EE] text-[#58665E] ring-1 ring-[#E4E7DF]',
      };

  const renderedValue =
    typeof numericValue === 'number' && formatter ? (
      <AnimatedNumber value={numericValue} formatter={formatter} />
    ) : (
      value
    );

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border p-5 flex items-start justify-between gap-3.5 transition-all duration-200 hover:shadow-[0_16px_34px_-10px_rgba(4,20,14,0.28)]',
        heroSurface[variant]
      )}
    >
      {/* Subtle decorative glow + optional rising sparkline bars */}
      {isHeroDark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10 blur-2xl"
        />
      )}

      {showSparkline && (
        <svg
          viewBox="0 0 80 42"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute right-3 bottom-2 w-20 h-10 opacity-35"
        >
          <rect x="6" y="28" width="8" height="14" rx="2" fill="currentColor" opacity="0.45" />
          <rect x="19" y="22" width="8" height="20" rx="2" fill="currentColor" opacity="0.55" />
          <rect x="32" y="25" width="8" height="17" rx="2" fill="currentColor" opacity="0.6" />
          <rect x="45" y="14" width="8" height="28" rx="2" fill="currentColor" opacity="0.72" />
          <rect x="58" y="8" width="8" height="34" rx="2" fill="currentColor" opacity="0.88" />
          <path d="M8 25L23 19L36 21L49 11L64 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {Icon && isHeroDark && (
        <div className={cn('relative z-10 p-3 rounded-full shrink-0 self-center', iconBg[accent])}>
          <Icon className="w-5 h-5" />
        </div>
      )}

      <div className="relative z-10 min-w-0 flex-1">
        <p
          className={cn(
            'text-[11px] font-semibold uppercase tracking-[0.08em] truncate',
            isHeroDark ? 'text-white/85' : 'text-[#5C6B62]'
          )}
        >
          {title}
        </p>
        <p
          className={cn(
            'text-2xl font-bold mt-1.5 tracking-tight tabular-nums truncate',
            isHeroDark ? 'text-white' : 'text-[#0B2B20]'
          )}
        >
          {renderedValue}
        </p>
        {subtitle && (
          <p
            className={cn(
              'text-xs mt-1 truncate',
              isHeroDark ? 'text-white/80' : 'text-[#6A7870]'
            )}
          >
            {subtitle}
          </p>
        )}
      </div>

      {Icon && !isHeroDark && (
        <div className={cn('relative z-10 p-2.5 rounded-xl shrink-0', iconBg[accent])}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

// ==========================================
// INPUT / SELECT / TEXTAREA
// ==========================================
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-semibold text-[#26342D] mb-1.5 tracking-wide">
            {label} {props.required && <span className="text-red-500">*</span>}
          </label>
        )}
        <input
          ref={ref}
          className={cn(
            'w-full px-3.5 py-2.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] placeholder:text-[#7A857D]/75 focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 focus:shadow-[0_0_0_4px_rgba(197,164,109,0.1)] transition-all duration-200 disabled:bg-[#F7F5EE] disabled:text-[#7A857D]',
            error && 'border-red-400 focus:border-red-500 focus:ring-red-200',
            className
          )}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        {helperText && !error && (
          <p className="mt-1 text-xs text-[#6A7870]">{helperText}</p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, placeholder, className, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-semibold text-[#26342D] mb-1.5 tracking-wide">
            {label} {props.required && <span className="text-red-500">*</span>}
          </label>
        )}
        <select
          ref={ref}
          className={cn(
            'w-full px-3.5 py-2.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200 disabled:bg-[#F7F5EE]',
            error && 'border-red-400',
            className
          )}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-semibold text-[#26342D] mb-1.5 tracking-wide">
            {label} {props.required && <span className="text-red-500">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          rows={3}
          className={cn(
            'w-full px-3.5 py-2.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] placeholder:text-[#7A857D]/75 focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 focus:shadow-[0_0_0_4px_rgba(197,164,109,0.1)] transition-all duration-200',
            error && 'border-red-400',
            className
          )}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

// ==========================================
// BADGE
// ==========================================
export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'danger' | 'neutral' | 'gold' | 'green';
  className?: string;
}) {
  const styles = {
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    green: 'bg-[#245C3A]/10 text-[#173F2A] border-[#245C3A]/20',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    gold: 'bg-[#D4A84B]/20 text-[#8A6619] border-[#D4A84B]/40',
    danger: 'bg-red-50 text-red-700 border-red-200',
    neutral: 'bg-[#F8F7F0] text-[#5C665E] border-[#E5E9E2]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status?: string }) {
  const s = (status || 'PENDING').toUpperCase();
  if (s === 'PAID') return <Badge variant="success">Paid</Badge>;
  if (s === 'PARTIAL') return <Badge variant="warning">Partial</Badge>;
  return <Badge variant="danger">Pending</Badge>;
}

// ==========================================
// MODAL
// ==========================================
export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const prefersReduced = useReducedMotion();

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="jv-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0 : 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B2B20]/50 backdrop-blur-[4px] overflow-y-auto no-print"
        >
          <motion.div
            key="jv-modal-panel"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: prefersReduced ? 0.1 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'w-full bg-white rounded-2xl border border-[#DFDCD0] shadow-[0_28px_70px_-15px_rgba(11,43,32,0.38)] overflow-hidden my-auto',
              sizes[size]
            )}
          >
            {/* Refined Champagne-Gold luxury top hairline */}
            <div className="h-1 w-full bg-gradient-to-r from-[#0B2B20] via-[#C5A46D] to-[#176B45]" />

            <div className="flex items-start justify-between px-6 py-4 border-b border-[#E8E5DA] bg-[#F7F5EE]/90">
              <div>
                <h3 className="text-lg font-bold text-[#0B2B20] tracking-tight">{title}</h3>
                {subtitle && <p className="text-xs text-[#6A7870] mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-[#6A7870] hover:text-[#176B45] hover:bg-[#E8EFE9] hover:rotate-90 transition-all duration-200"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-[80vh] overflow-y-auto bg-gradient-to-b from-white to-[#FAF9F5]/60">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ==========================================
// PAGE HEADER
// ==========================================
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0B2B20] tracking-tight">{title}</h1>
        {description && (
          <p className="text-sm text-[#6A7870] mt-1">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

// ==========================================
// FEEDBACK STATES (Loading / Empty / Alert)
// ==========================================
export function LoadingState({ message = 'Loading records...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-[#7A857D]">
      <Loader2 className="w-8 h-8 animate-spin text-[#245C3A] mb-3" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

export function EmptyState({
  title = 'No records found',
  description = 'Get started by adding a new record using the button above.',
  action,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#F8F7F0] border border-[#E5E9E2] flex items-center justify-center mb-3 text-[#7A857D]">
        <Inbox className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-[#202B24]">{title}</h3>
      <p className="text-sm text-[#7A857D] mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function AlertBanner({
  type = 'error',
  message,
  onDismiss,
}: {
  type?: 'error' | 'success';
  message: string;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  const isErr = type === 'error';
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm mb-4',
        isErr
          ? 'bg-red-50 border-red-200 text-red-800'
          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
      )}
    >
      <div className="flex items-center gap-2.5">
        {isErr ? (
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
        )}
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="p-1 hover:opacity-70">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

// ==========================================
// TABLE PAGINATION (With Tactile Transitions)
// ==========================================
export function TablePagination({
  currentPage,
  totalItems,
  pageSize = 10,
  itemLabel = 'records',
  onPageChange,
}: {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  itemLabel?: string;
  onPageChange: (page: number, direction: 'next' | 'prev') => void;
}) {
  if (totalItems <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  const getVisiblePages = (): Array<number | 'ellipsis-left' | 'ellipsis-right'> => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1];
    if (safePage > 3) pages.push('ellipsis-left');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let p = start; p <= end; p++) pages.push(p);
    if (safePage < totalPages - 2) pages.push('ellipsis-right');
    pages.push(totalPages);
    return pages;
  };

  const goToPage = (target: number) => {
    if (target < 1 || target > totalPages || target === safePage) return;
    onPageChange(target, target > safePage ? 'next' : 'prev');
  };

  return (
    <div className="px-5 py-3.5 bg-[#F8F7F0] border-t border-[#E5E9E2] flex flex-wrap items-center justify-between gap-3 text-xs text-[#7A857D]">
      <div className="flex items-center gap-2">
        <span>
          Showing <strong className="text-[#202B24]">{startItem}–{endItem}</strong> of{' '}
          <strong className="text-[#202B24]">{totalItems}</strong> {itemLabel}
        </span>
        <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-white border border-[#E5E9E2] text-[11px] font-medium text-[#245C3A]">
          Page {safePage} of {totalPages}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => goToPage(safePage - 1)}
          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-semibold border border-[#E5E9E2] bg-white text-[#202B24] transition-all duration-200 hover:bg-[#245C3A]/5 hover:border-[#245C3A]/30 active:scale-95 disabled:opacity-45 disabled:pointer-events-none"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Previous
        </button>

        <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-white/80 border border-[#E5E9E2]">
          {getVisiblePages().map((entry) =>
            typeof entry === 'string' ? (
              <span key={entry} className="px-1.5 text-[#7A857D] select-none">
                ...
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => goToPage(entry)}
                aria-current={entry === safePage ? 'page' : undefined}
                className={cn(
                  'min-w-[30px] h-7 px-2 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-95',
                  entry === safePage
                    ? 'bg-[#245C3A] text-white shadow-sm scale-[1.04]'
                    : 'text-[#202B24] hover:bg-[#245C3A]/10'
                )}
              >
                {entry}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => goToPage(safePage + 1)}
          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-semibold border border-[#E5E9E2] bg-white text-[#202B24] transition-all duration-200 hover:bg-[#245C3A]/5 hover:border-[#245C3A]/30 active:scale-95 disabled:opacity-45 disabled:pointer-events-none"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

