import { APP_LOCALE } from './constants';

/**
 * Formats an integer amount in Indonesian Rupiah using `id-ID` grouping, e.g. "Rp 550.000".
 */
export function formatIDR(amountIdr: number, opts?: { compact?: boolean }): string {
  const rounded = Math.round(amountIdr);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);

  if (opts?.compact) {
    if (abs >= 1_000_000) {
      const m = abs / 1_000_000;
      return `${sign}Rp ${Number.isInteger(m) ? m : m.toFixed(1).replace('.', ',')} jt`;
    }
    if (abs >= 1_000) {
      return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
    }
  }

  const formatted = new Intl.NumberFormat(APP_LOCALE, {
    maximumFractionDigits: 0,
  }).format(abs);
  return `${sign}Rp ${formatted}`;
}

/** Converts minutes since midnight (e.g. 540) to "09:00" */
export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Converts "HH:mm" to minutes since midnight */
export function timeToMinutes(time: string): number {
  const [hStr, mStr] = time.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) {
    throw new Error(`Invalid time format: ${time}`);
  }
  return h * 60 + m;
}

/** Formats a minute range like "14:00–16:00 WIB" */
export function formatTimeRangeWib(startMinute: number, endMinute: number): string {
  return `${minutesToTime(startMinute)}–${minutesToTime(endMinute)} WIB`;
}

/** Builds a MeetingLab invoice number such as "ML-INV-2026-000123" */
export function buildInvoiceNumber(sequence: number, year = 2026): string {
  return `ML-INV-${year}-${String(sequence).padStart(6, '0')}`;
}

/** Builds a MeetingLab booking code such as "ML-BK-260412" */
export function buildBookingCode(sequence: number): string {
  return `ML-BK-${String(100000 + sequence).slice(-6)}`;
}

/** Formats hours cleanly, e.g. 6.5 -> "6.5 h", 8 -> "8 h" */
export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} h`;
}

/**
 * Returns the current date string (YYYY-MM-DD) and current minute of day in Asia/Jakarta (UTC+7).
 * Uses Intl.DateTimeFormat so it has zero external timezone database dependency and works everywhere.
 */
export function getJakartaNowParts(now: Date = new Date()): {
  dateWib: string;
  minuteOfDay: number;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const val = parts.find((p) => p.type === type)?.value ?? '0';
    return Number(val);
  };

  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = get('hour') === 24 ? 0 : get('hour');
  const minute = get('minute');

  const dateWib = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return {
    dateWib,
    minuteOfDay: hour * 60 + minute,
    year,
    month,
    day,
    hour,
    minute,
  };
}

/** Adds days to a YYYY-MM-DD calendar string safely without DST drift (WIB has no DST) */
export function addDaysToDateWib(dateWib: string, days: number): string {
  const [y, m, d] = dateWib.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Converts a WIB date (YYYY-MM-DD) + minute of day to a UTC Date instance */
export function wibDateTimeToUtc(dateWib: string, minuteOfDay: number): Date {
  const [y, m, d] = dateWib.split('-').map(Number);
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  // Asia/Jakarta is fixed UTC+07:00
  return new Date(Date.UTC(y, m - 1, d, hour - 7, minute, 0, 0));
}

/** Formats YYYY-MM-DD in human English (e.g. "Thu, 18 Dec 2026") */
export function formatDateWibReadable(dateWib: string): string {
  const utc = wibDateTimeToUtc(dateWib, 12 * 60);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(utc);
}

/** Formats an ISO timestamp in Jakarta WIB */
export function formatIsoToWib(iso: string, includeTime = true): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(includeTime
      ? {
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23' as const,
        }
      : {}),
  }).format(date);
}

