export type PayrollWeekDay =
  | 'SUNDAY'
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY';

const DAY_INDEX: Record<PayrollWeekDay, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function normalizeWeekStartDay(value?: string | null): PayrollWeekDay {
  const upper = String(value || 'MONDAY').trim().toUpperCase() as PayrollWeekDay;
  return upper in DAY_INDEX ? upper : 'MONDAY';
}

export function toYmd(input: string | Date): string {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid date value: ${String(input)}`);
  }
  return d.toISOString().slice(0, 10);
}

export function parseYmdUtc(ymd: string): Date {
  const normalized = toYmd(ymd);
  const [y, m, d] = normalized.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new Error(`Invalid calendar date: ${ymd}`);
  }
  return dt;
}

export function endOfYmdUtc(ymd: string): Date {
  const start = parseYmdUtc(ymd);
  return new Date(start.getTime() + MS_PER_DAY - 1);
}

export function addDaysYmd(ymd: string, days: number): string {
  const dt = parseYmdUtc(ymd);
  const shifted = new Date(dt.getTime() + days * MS_PER_DAY);
  return shifted.toISOString().slice(0, 10);
}

export function formatDisplayDate(input: string | Date): string {
  const [y, m, d] = toYmd(input).split('-');
  return `${d}/${m}/${y}`;
}

export interface PayrollPeriodOption {
  weekStartDate: string;
  weekEndDate: string;
  startDayName: string;
  endDayName: string;
  label: string;
  isCurrentWeek: boolean;
}

export function getPayrollWeekForDate(
  inputDate: string | Date,
  weekStartDay: PayrollWeekDay = 'MONDAY'
): PayrollPeriodOption {
  const targetYmd = toYmd(inputDate);
  const targetUtc = parseYmdUtc(targetYmd);
  const configuredStart = DAY_INDEX[normalizeWeekStartDay(weekStartDay)];
  const dow = targetUtc.getUTCDay();
  const offset = (dow - configuredStart + 7) % 7;

  const weekStartDate = addDaysYmd(targetYmd, -offset);
  const weekEndDate = addDaysYmd(weekStartDate, 6);
  const startUtc = parseYmdUtc(weekStartDate);
  const endUtc = parseYmdUtc(weekEndDate);

  const todayYmd = toYmd(new Date());
  const isCurrentWeek = todayYmd >= weekStartDate && todayYmd <= weekEndDate;

  return {
    weekStartDate,
    weekEndDate,
    startDayName: SHORT_DAY_LABELS[startUtc.getUTCDay()],
    endDayName: SHORT_DAY_LABELS[endUtc.getUTCDay()],
    label: `${formatDisplayDate(weekStartDate)} – ${formatDisplayDate(weekEndDate)} (${SHORT_DAY_LABELS[startUtc.getUTCDay()]}–${SHORT_DAY_LABELS[endUtc.getUTCDay()]})`,
    isCurrentWeek,
  };
}

export function listConsecutivePayrollPeriods(
  weekStartDay: PayrollWeekDay = 'MONDAY',
  pastWeeks = 12,
  futureWeeks = 1
): PayrollPeriodOption[] {
  const current = getPayrollWeekForDate(new Date(), weekStartDay);
  const periods: PayrollPeriodOption[] = [];
  for (let offset = futureWeeks; offset >= -pastWeeks; offset--) {
    const start = addDaysYmd(current.weekStartDate, offset * 7);
    periods.push(getPayrollWeekForDate(start, weekStartDay));
  }
  return periods;
}

export function validatePayrollPeriod(
  weekStartDate: string,
  weekEndDate: string,
  weekStartDay: PayrollWeekDay = 'MONDAY'
): {
  valid: boolean;
  error?: string;
  weekStartDate: string;
  weekEndDate: string;
  suggestedPeriod: PayrollPeriodOption;
} {
  const normalizedStart = toYmd(weekStartDate);
  const normalizedEnd = toYmd(weekEndDate);
  const startUtc = parseYmdUtc(normalizedStart);
  const endUtc = parseYmdUtc(normalizedEnd);
  const configured = normalizeWeekStartDay(weekStartDay);
  const expectedDow = DAY_INDEX[configured];
  const expectedEndDow = (expectedDow + 6) % 7;
  const suggestedPeriod = getPayrollWeekForDate(normalizedStart, configured);

  if (endUtc.getTime() < startUtc.getTime()) {
    return {
      valid: false,
      error: `Invalid salary period: End date (${formatDisplayDate(normalizedEnd)}) cannot be earlier than start date (${formatDisplayDate(normalizedStart)}).`,
      weekStartDate: normalizedStart,
      weekEndDate: normalizedEnd,
      suggestedPeriod,
    };
  }

  const diffDays = Math.round((endUtc.getTime() - startUtc.getTime()) / MS_PER_DAY);
  if (diffDays !== 6) {
    return {
      valid: false,
      error: `Invalid weekly period (${diffDays + 1} days selected). Weekly salary periods must span exactly 7 consecutive calendar days (${DAY_LABELS[expectedDow]}–${DAY_LABELS[expectedEndDow]}). Suggested period: ${suggestedPeriod.label}.`,
      weekStartDate: normalizedStart,
      weekEndDate: normalizedEnd,
      suggestedPeriod,
    };
  }

  if (startUtc.getUTCDay() !== expectedDow) {
    return {
      valid: false,
      error: `Invalid payroll start day: Configured weekly payroll starts on ${DAY_LABELS[expectedDow]}. Selected ${formatDisplayDate(normalizedStart)} is a ${DAY_LABELS[startUtc.getUTCDay()]}. Use aligned period ${suggestedPeriod.label} to prevent overlapping weeks.`,
      weekStartDate: normalizedStart,
      weekEndDate: normalizedEnd,
      suggestedPeriod,
    };
  }

  return {
    valid: true,
    weekStartDate: normalizedStart,
    weekEndDate: normalizedEnd,
    suggestedPeriod,
  };
}

export function periodsOverlap(
  startA: string | Date,
  endA: string | Date,
  startB: string | Date,
  endB: string | Date
): boolean {
  const aS = toYmd(startA);
  const aE = toYmd(endA);
  const bS = toYmd(startB);
  const bE = toYmd(endB);
  return aS <= bE && aE >= bS;
}

export function getOverlapDateRange(
  startA: string | Date,
  endA: string | Date,
  startB: string | Date,
  endB: string | Date
): { overlapStart: string; overlapEnd: string } | null {
  const aS = toYmd(startA);
  const aE = toYmd(endA);
  const bS = toYmd(startB);
  const bE = toYmd(endB);
  if (aS > bE || aE < bS) return null;
  return {
    overlapStart: aS >= bS ? aS : bS,
    overlapEnd: aE <= bE ? aE : bE,
  };
}

