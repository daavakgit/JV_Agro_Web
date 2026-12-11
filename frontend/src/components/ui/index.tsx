'use client';

import React from 'react';
import { cn } from '@/lib/utils';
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
    primary: 'bg-[#245C3A] text-white hover:bg-[#173F2A] border border-transparent shadow-sm',
    secondary: 'bg-[#F8F7F0] text-[#202B24] hover:bg-[#ECEAE0] border border-[#E5E9E2]',
    outline: 'bg-white text-[#245C3A] border border-[#245C3A]/30 hover:bg-[#245C3A]/5',
    ghost: 'bg-transparent text-[#202B24] hover:bg-[#F8F7F0] border border-transparent',
    danger: 'bg-red-600 text-white hover:bg-red-700 border border-transparent shadow-sm',
    gold: 'bg-[#D4A84B] text-[#173F2A] font-semibold hover:bg-[#C2963D] border border-transparent shadow-sm',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-4 py-2 text-sm rounded-lg gap-2',
    lg: 'px-5 py-2.5 text-base rounded-xl gap-2',
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#245C3A]/30 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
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
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-white border border-[#E5E9E2] rounded-xl shadow-card',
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
  subtitle,
  icon: Icon,
  accent = 'green',
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: 'green' | 'gold' | 'dark' | 'red' | 'neutral';
}) {
  const iconBg = {
    green: 'bg-[#245C3A]/10 text-[#245C3A]',
    gold: 'bg-[#D4A84B]/15 text-[#9B7523]',
    dark: 'bg-[#173F2A] text-[#D4A84B]',
    red: 'bg-red-50 text-red-700',
    neutral: 'bg-[#F8F7F0] text-[#7A857D]',
  };

  return (
    <Card className="p-5 flex items-start justify-between gap-4 hover:border-[#245C3A]/30 transition-colors">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-[#7A857D] truncate">
          {title}
        </p>
        <p className="text-2xl font-bold text-[#202B24] mt-1.5 tracking-tight truncate">
          {value}
        </p>
        {subtitle && (
          <p className="text-xs text-[#7A857D] mt-1 truncate">{subtitle}</p>
        )}
      </div>
      {Icon && (
        <div className={cn('p-2.5 rounded-xl shrink-0', iconBg[accent])}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </Card>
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
          <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
            {label} {props.required && <span className="text-red-500">*</span>}
          </label>
        )}
        <input
          ref={ref}
          className={cn(
            'w-full px-3.5 py-2 text-sm bg-white border border-[#E5E9E2] rounded-lg text-[#202B24] placeholder:text-[#7A857D]/70 focus:outline-none focus:border-[#245C3A] focus:ring-2 focus:ring-[#245C3A]/15 transition-colors disabled:bg-[#F8F7F0] disabled:text-[#7A857D]',
            error && 'border-red-400 focus:border-red-500 focus:ring-red-200',
            className
          )}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        {helperText && !error && (
          <p className="mt-1 text-xs text-[#7A857D]">{helperText}</p>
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
          <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
            {label} {props.required && <span className="text-red-500">*</span>}
          </label>
        )}
        <select
          ref={ref}
          className={cn(
            'w-full px-3.5 py-2 text-sm bg-white border border-[#E5E9E2] rounded-lg text-[#202B24] focus:outline-none focus:border-[#245C3A] focus:ring-2 focus:ring-[#245C3A]/15 transition-colors disabled:bg-[#F8F7F0]',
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
          <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
            {label} {props.required && <span className="text-red-500">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          rows={3}
          className={cn(
            'w-full px-3.5 py-2 text-sm bg-white border border-[#E5E9E2] rounded-lg text-[#202B24] placeholder:text-[#7A857D]/70 focus:outline-none focus:border-[#245C3A] focus:ring-2 focus:ring-[#245C3A]/15 transition-colors',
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
  if (!isOpen) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#173F2A]/40 backdrop-blur-[2px] overflow-y-auto no-print">
      <div
        className={cn(
          'w-full bg-white rounded-2xl border border-[#E5E9E2] shadow-elevated overflow-hidden my-auto',
          sizes[size]
        )}
      >
        <div className="flex items-start justify-between px-6 py-4 border-b border-[#E5E9E2] bg-[#F8F7F0]/60">
          <div>
            <h3 className="text-lg font-bold text-[#202B24]">{title}</h3>
            {subtitle && <p className="text-xs text-[#7A857D] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#7A857D] hover:text-[#202B24] hover:bg-[#E5E9E2]/60 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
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
        <h1 className="text-2xl font-bold text-[#202B24] tracking-tight">{title}</h1>
        {description && (
          <p className="text-sm text-[#7A857D] mt-1">{description}</p>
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

