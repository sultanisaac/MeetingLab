export interface CalendarDayCell {
  dateWib: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isSelectable: boolean;
  isPast: boolean;
  isWeekend: boolean;
}

export interface WibMonthGrid {
  year: number;
  month: number; // 1-12
  monthLabel: string;
  canGoPrev: boolean;
  canGoNext: boolean;
  cells: CalendarDayCell[];
}

export const CALENDAR_WEEKDAYS_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const CALENDAR_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function parseDateWibParts(dateWib: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateWib.split('-').map(Number);
  return {
    year: y || 2026,
    month: m || 1,
    day: d || 1,
  };
}

export function formatYearMonthDay(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const utc = new Date(Date.UTC(year, month - 1 + deltaMonths, 1, 12, 0, 0));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
  };
}

/**
 * Returns selectable year numbers spanning [minDateWib, maxDateWib].
 */
export function getYearsInRange(minDateWib: string, maxDateWib: string): number[] {
  const minY = parseDateWibParts(minDateWib).year;
  const maxY = parseDateWibParts(maxDateWib).year;
  const years: number[] = [];
  for (let y = minY; y <= maxY; y++) {
    years.push(y);
  }
  return years;
}

/**
 * Returns selectable months (1-12) for a given year within [minDateWib, maxDateWib].
 */
export function getMonthsForYearInRange(
  year: number,
  minDateWib: string,
  maxDateWib: string,
): Array<{ month: number; label: string }> {
  const minParts = parseDateWibParts(minDateWib);
  const maxParts = parseDateWibParts(maxDateWib);
  const startMonth = year === minParts.year ? minParts.month : 1;
  const endMonth = year === maxParts.year ? maxParts.month : 12;

  const months: Array<{ month: number; label: string }> = [];
  for (let m = startMonth; m <= endMonth; m++) {
    months.push({ month: m, label: CALENDAR_MONTH_NAMES[m - 1] });
  }
  return months;
}

/**
 * Validates manually typed Day (DD), Month (MM), and Year (YYYY) inputs against
 * real calendar dates and the allowed WIB booking window [minDateWib, maxDateWib].
 */
export function validateTypedDateParts({
  dayStr,
  monthStr,
  yearStr,
  minDateWib,
  maxDateWib,
}: {
  dayStr: string;
  monthStr: string;
  yearStr: string;
  minDateWib: string;
  maxDateWib: string;
}): { ok: true; dateWib: string } | { ok: false; error: string } {
  const dClean = dayStr.trim();
  const mClean = monthStr.trim();
  const yClean = yearStr.trim();

  if (!/^\d{1,2}$/.test(dClean) || !/^\d{1,2}$/.test(mClean) || !/^\d{4}$/.test(yClean)) {
    return { ok: false, error: 'Enter a valid DD / MM / YYYY date.' };
  }

  const day = Number(dClean);
  const month = Number(mClean);
  const year = Number(yClean);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { ok: false, error: 'Please enter a valid day (1–31) and month (1–12).' };
  }

  // Verify real calendar date (rejects e.g. 31/02/2027 or 31/04/2027)
  const utc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() + 1 !== month ||
    utc.getUTCDate() !== day
  ) {
    return { ok: false, error: `${dClean}/${mClean}/${yClean} is not a real calendar date.` };
  }

  const dateWib = formatYearMonthDay(year, month, day);
  if (dateWib < minDateWib) {
    return { ok: false, error: 'That date is in the past. Choose today or later.' };
  }
  if (dateWib > maxDateWib) {
    return { ok: false, error: 'Bookings are open up to 12 months ahead.' };
  }

  return { ok: true, dateWib };
}

/**
 * Builds a timezone-safe, Monday-first full month calendar grid in WIB (UTC+7)
 * without relying on the user's browser local timezone.
 */
export function buildWibMonthGrid({
  year,
  month,
  minDateWib,
  maxDateWib,
  todayWib,
}: {
  year: number;
  month: number;
  minDateWib: string;
  maxDateWib: string;
  todayWib: string;
}): WibMonthGrid {
  const firstOfMonthUtc = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const daysInMonth = new Date(Date.UTC(year, month, 0, 12, 0, 0)).getUTCDate();

  // Convert JS getUTCDay() (0=Sun..6=Sat) to Monday-first index (0=Mon..6=Sun)
  const firstWeekdayMonIndex = (firstOfMonthUtc.getUTCDay() + 6) % 7;
  const totalSlots = Math.ceil((firstWeekdayMonIndex + daysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalSlots; i++) {
    const dayOffset = i - firstWeekdayMonIndex;
    const cellUtc = new Date(Date.UTC(year, month - 1, 1 + dayOffset, 12, 0, 0));
    const cy = cellUtc.getUTCFullYear();
    const cm = cellUtc.getUTCMonth() + 1;
    const cd = cellUtc.getUTCDate();
    const dateWib = formatYearMonthDay(cy, cm, cd);
    const weekdayUtc = cellUtc.getUTCDay();

    cells.push({
      dateWib,
      dayNumber: cd,
      inCurrentMonth: cy === year && cm === month,
      isToday: dateWib === todayWib,
      isSelectable: dateWib >= minDateWib && dateWib <= maxDateWib,
      isPast: dateWib < todayWib,
      isWeekend: weekdayUtc === 0 || weekdayUtc === 6,
    });
  }

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(firstOfMonthUtc);

  const minParts = parseDateWibParts(minDateWib);
  const maxParts = parseDateWibParts(maxDateWib);
  const currentMonthKey = year * 12 + (month - 1);
  const minMonthKey = minParts.year * 12 + (minParts.month - 1);
  const maxMonthKey = maxParts.year * 12 + (maxParts.month - 1);

  return {
    year,
    month,
    monthLabel,
    canGoPrev: currentMonthKey > minMonthKey,
    canGoNext: currentMonthKey < maxMonthKey,
    cells,
  };
}

