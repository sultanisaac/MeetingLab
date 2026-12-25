import { describe, expect, it } from 'vitest';
import {
  buildWibMonthGrid,
  getMonthsForYearInRange,
  getYearsInRange,
  shiftYearMonth,
  validateTypedDateParts,
} from '@/lib/calendar-grid';

describe('buildWibMonthGrid', () => {
  it('builds a Monday-first grid across the Dec 2026 -> Jan 2027 year boundary', () => {
    const dec = buildWibMonthGrid({
      year: 2026,
      month: 12,
      todayWib: '2026-12-26',
      minDateWib: '2026-12-26',
      maxDateWib: '2027-01-24',
    });

    expect(dec.monthLabel).toBe('December 2026');
    expect(dec.canGoPrev).toBe(false);
    expect(dec.canGoNext).toBe(true);
    expect(dec.cells.length % 7).toBe(0);

    // Dec 1, 2026 is a Tuesday -> index 0 is Monday Nov 30, 2026
    expect(dec.cells[0]?.dateWib).toBe('2026-11-30');
    expect(dec.cells[0]?.inCurrentMonth).toBe(false);
    expect(dec.cells[0]?.isSelectable).toBe(false);

    // Dec 25 is past; Dec 26 is Today & selectable; trailing Jan 1-3 are selectable too
    const dec25 = dec.cells.find((c) => c.dateWib === '2026-12-25');
    const dec26 = dec.cells.find((c) => c.dateWib === '2026-12-26');
    const jan01 = dec.cells.find((c) => c.dateWib === '2027-01-01');
    expect(dec25?.isSelectable).toBe(false);
    expect(dec25?.isPast).toBe(true);
    expect(dec26?.isToday).toBe(true);
    expect(dec26?.isSelectable).toBe(true);
    expect(jan01?.inCurrentMonth).toBe(false);
    expect(jan01?.isSelectable).toBe(true);
  });

  it('clamps navigation and disabled dates in January 2027', () => {
    const next = shiftYearMonth(2026, 12, 1);
    expect(next).toEqual({ year: 2027, month: 1 });

    const jan = buildWibMonthGrid({
      year: next.year,
      month: next.month,
      todayWib: '2026-12-26',
      minDateWib: '2026-12-26',
      maxDateWib: '2027-01-24',
    });

    expect(jan.monthLabel).toBe('January 2027');
    expect(jan.canGoPrev).toBe(true);
    expect(jan.canGoNext).toBe(false);
    expect(jan.cells.find((c) => c.dateWib === '2027-01-24')?.isSelectable).toBe(true);
    expect(jan.cells.find((c) => c.dateWib === '2027-01-25')?.isSelectable).toBe(false);
  });

  it('handles leap year February 2028 correctly', () => {
    const feb = buildWibMonthGrid({
      year: 2028,
      month: 2,
      todayWib: '2028-02-10',
      minDateWib: '2028-02-10',
      maxDateWib: '2028-03-10',
    });

    expect(feb.cells.find((c) => c.dateWib === '2028-02-29')?.inCurrentMonth).toBe(true);
    expect(feb.cells.find((c) => c.dateWib === '2028-02-29')?.isSelectable).toBe(true);
  });

  it('computes selectable years and months across a 12-month booking horizon', () => {
    const years = getYearsInRange('2026-12-26', '2027-12-25');
    expect(years).toEqual([2026, 2027]);

    const months2026 = getMonthsForYearInRange(2026, '2026-12-26', '2027-12-25');
    expect(months2026.map((m) => m.month)).toEqual([12]);

    const months2027 = getMonthsForYearInRange(2027, '2026-12-26', '2027-12-25');
    expect(months2027.map((m) => m.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('validates typed DD / MM / YYYY inputs strictly against real dates and 12-month bounds', () => {
    const ok = validateTypedDateParts({
      dayStr: '15',
      monthStr: '06',
      yearStr: '2027',
      minDateWib: '2026-12-26',
      maxDateWib: '2027-12-25',
    });
    expect(ok).toEqual({ ok: true, dateWib: '2027-06-15' });

    const invalidCal = validateTypedDateParts({
      dayStr: '31',
      monthStr: '02',
      yearStr: '2027',
      minDateWib: '2026-12-26',
      maxDateWib: '2027-12-25',
    });
    expect(invalidCal.ok).toBe(false);

    const past = validateTypedDateParts({
      dayStr: '01',
      monthStr: '12',
      yearStr: '2026',
      minDateWib: '2026-12-26',
      maxDateWib: '2027-12-25',
    });
    expect(past.ok).toBe(false);

    const tooFar = validateTypedDateParts({
      dayStr: '10',
      monthStr: '01',
      yearStr: '2028',
      minDateWib: '2026-12-26',
      maxDateWib: '2027-12-25',
    });
    expect(tooFar.ok).toBe(false);
  });
});

