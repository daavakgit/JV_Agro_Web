import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number | string | undefined | null, symbol = '₹'): string {
  const num = Number(amount || 0);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
  return `${symbol}${formatted}`;
}

export function formatNumber(val: number | string | undefined | null): string {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateStr: string | Date | undefined | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function toInputDate(date?: Date | string): string {
  const d = date ? new Date(date) : new Date();
  return d.toISOString().split('T')[0];
}

export function exportToCSV(filename: string, rows: Record<string, any>[]) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvContent = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] === null || row[h] === undefined ? '' : String(row[h]);
          const escaped = val.replace(/"/g, '""');
          return `"${escaped}"`;
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const INVENTORY_STATUSES = [
  'Purchased',
  'Stored in Warehouse',
  'Urikkaradhu',
  'Perikkaradhu',
  'Pudi Katturadhu',
  'Ambram Processing',
  'Muttai Kattudhal',
  'Ready for Sale',
  'Sold',
];

export const PROCESSING_STAGES = [
  'Urikkaradhu',
  'Perikkaradhu',
  'Pudi Kattudhal',
  'Ambram Pottu Maathudhal',
  'Muttai Kattudhal',
  'Muttai Maathudhal',
];

