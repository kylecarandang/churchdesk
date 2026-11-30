import type { DateRange, PeriodPreset } from '../types/database';

export const PH_TIMEZONE = 'Asia/Manila';

const phpFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPHP(amount: number | string | null | undefined): string {
  const numeric = typeof amount === 'string' ? Number(amount) : (amount ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return phpFormatter.format(safeValue);
}

/**
 * Returns today's YYYY-MM-DD date in Asia/Manila timezone.
 */
export function getTodayPH(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PH_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthYearPH(now: Date = new Date()): { year: number; month: number } {
  const [y, m] = getTodayPH(now).split('-').map(Number);
  return { year: y, month: m };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function getPeriodDateRange(
  preset: PeriodPreset,
  customStart?: string,
  customEnd?: string,
  now: Date = new Date()
): DateRange {
  const { year, month } = getCurrentMonthYearPH(now);

  if (preset === 'current_month') {
    const startDate = `${year}-${pad2(month)}-01`;
    const endDate = `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`;
    const label = new Intl.DateTimeFormat('en-PH', {
      timeZone: 'UTC',
      month: 'long',
      year: 'numeric',
    }).format(new Date(Date.UTC(year, month - 1, 1)));
    return { startDate, endDate, label };
  }

  if (preset === 'previous_month') {
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const startDate = `${prevYear}-${pad2(prevMonth)}-01`;
    const endDate = `${prevYear}-${pad2(prevMonth)}-${pad2(daysInMonth(prevYear, prevMonth))}`;
    const label = new Intl.DateTimeFormat('en-PH', {
      timeZone: 'UTC',
      month: 'long',
      year: 'numeric',
    }).format(new Date(Date.UTC(prevYear, prevMonth - 1, 1)));
    return { startDate, endDate, label };
  }

  if (preset === 'current_year') {
    return {
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      label: `Year ${year}`,
    };
  }

  const today = getTodayPH(now);
  const startDate = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart) ? customStart : `${year}-${pad2(month)}-01`;
  const endDate = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : today;
  const orderedStart = startDate <= endDate ? startDate : endDate;
  const orderedEnd = startDate <= endDate ? endDate : startDate;

  return {
    startDate: orderedStart,
    endDate: orderedEnd,
    label: `${formatDatePH(orderedStart)} – ${formatDatePH(orderedEnd)}`,
  };
}

export function formatDatePH(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(Date.UTC(y, m - 1, d)));
  }

  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: PH_TIMEZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTimePH(isoStr: string | null | undefined): string {
  if (!isoStr) return '—';
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr;
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: PH_TIMEZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

export function formatTime12h(timeStr: string | null | undefined): string {
  if (!timeStr) return '—';
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  const hour24 = Number(parts[0]);
  const minute = Number(parts[1]);
  if (!Number.isFinite(hour24) || !Number.isFinite(minute)) return timeStr;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}
