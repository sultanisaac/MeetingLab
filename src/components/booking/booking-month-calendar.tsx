'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  buildWibMonthGrid,
  CALENDAR_WEEKDAYS_MON_FIRST,
  getMonthsForYearInRange,
  getYearsInRange,
  parseDateWibParts,
  shiftYearMonth,
  validateTypedDateParts,
} from '@/lib/calendar-grid';
import { addDaysToDateWib, formatDateWibReadable } from '@/domain/format';

export function BookingMonthCalendar({
  selectedDateWib,
  todayWib,
  minDateWib,
  maxDateWib,
  onSelectDate,
  markedDates,
}: {
  selectedDateWib: string;
  todayWib: string;
  minDateWib: string;
  maxDateWib: string;
  onSelectDate: (dateWib: string) => void;
  /** Optional map of YYYY-MM-DD -> selected hour count to highlight dates already in the booking cart */
  markedDates?: Record<string, number>;
}) {
  const selectedParts = parseDateWibParts(selectedDateWib);
  const [navMonth, setNavMonth] = React.useState<{
    anchorDate: string;
    year: number;
    month: number;
  } | null>(null);

  // Typed DD / MM / YYYY draft synced without useEffect (resets automatically whenever selectedDateWib changes)
  const [typedDraft, setTypedDraft] = React.useState<{
    anchorDate: string;
    day: string;
    month: string;
    year: string;
  } | null>(null);
  const [typedError, setTypedError] = React.useState<string | null>(null);

  const monthInputRef = React.useRef<HTMLInputElement | null>(null);
  const yearInputRef = React.useRef<HTMLInputElement | null>(null);

  const currentInputs =
    typedDraft && typedDraft.anchorDate === selectedDateWib
      ? typedDraft
      : {
          anchorDate: selectedDateWib,
          day: String(selectedParts.day).padStart(2, '0'),
          month: String(selectedParts.month).padStart(2, '0'),
          year: String(selectedParts.year),
        };

  // Follow selectedDateWib automatically unless the user explicitly paged months for this selection
  const viewMonth =
    navMonth && navMonth.anchorDate === selectedDateWib
      ? { year: navMonth.year, month: navMonth.month }
      : { year: selectedParts.year, month: selectedParts.month };

  const grid = React.useMemo(
    () =>
      buildWibMonthGrid({
        year: viewMonth.year,
        month: viewMonth.month,
        minDateWib,
        maxDateWib,
        todayWib,
      }),
    [viewMonth.year, viewMonth.month, minDateWib, maxDateWib, todayWib],
  );

  const availableYears = React.useMemo(
    () => getYearsInRange(minDateWib, maxDateWib),
    [minDateWib, maxDateWib],
  );
  const availableMonths = React.useMemo(
    () => getMonthsForYearInRange(viewMonth.year, minDateWib, maxDateWib),
    [viewMonth.year, minDateWib, maxDateWib],
  );

  const tomorrowWib = React.useMemo(() => addDaysToDateWib(todayWib, 1), [todayWib]);
  const nextWeekWib = React.useMemo(() => addDaysToDateWib(todayWib, 7), [todayWib]);
  const nextMonthWib = React.useMemo(() => addDaysToDateWib(todayWib, 30), [todayWib]);

  const handleSelect = (dateWib: string) => {
    setNavMonth(null);
    setTypedDraft(null);
    setTypedError(null);
    onSelectDate(dateWib);
  };

  const handleStepMonth = (delta: -1 | 1) => {
    const shifted = shiftYearMonth(viewMonth.year, viewMonth.month, delta);
    setNavMonth({ anchorDate: selectedDateWib, year: shifted.year, month: shifted.month });
  };

  const handleMonthDropdownChange = (newMonth: number) => {
    setNavMonth({ anchorDate: selectedDateWib, year: viewMonth.year, month: newMonth });
  };

  const handleYearDropdownChange = (newYear: number) => {
    const validMonths = getMonthsForYearInRange(newYear, minDateWib, maxDateWib);
    const keepMonth = validMonths.some((m) => m.month === viewMonth.month)
      ? viewMonth.month
      : (validMonths[0]?.month ?? 1);
    setNavMonth({ anchorDate: selectedDateWib, year: newYear, month: keepMonth });
  };

  const updateTypedField = (field: 'day' | 'month' | 'year', raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '');
    const next = {
      anchorDate: selectedDateWib,
      day: field === 'day' ? digitsOnly.slice(0, 2) : currentInputs.day,
      month: field === 'month' ? digitsOnly.slice(0, 2) : currentInputs.month,
      year: field === 'year' ? digitsOnly.slice(0, 4) : currentInputs.year,
    };
    setTypedDraft(next);
    setTypedError(null);

    // Smooth cursor auto-advance on mobile & desktop
    if (field === 'day' && next.day.length === 2) {
      monthInputRef.current?.focus();
      monthInputRef.current?.select();
    } else if (field === 'month' && next.month.length === 2) {
      yearInputRef.current?.focus();
      yearInputRef.current?.select();
    }
  };

  const handleTypedJump = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const result = validateTypedDateParts({
      dayStr: currentInputs.day,
      monthStr: currentInputs.month,
      yearStr: currentInputs.year,
      minDateWib,
      maxDateWib,
    });
    if (!result.ok) {
      setTypedError(result.error);
      return;
    }
    handleSelect(result.dateWib);
  };

  const quickDates = [
    { label: 'Today', dateWib: todayWib, testId: 'calendar-quick-today' },
    { label: 'Tomorrow', dateWib: tomorrowWib, testId: 'calendar-quick-tomorrow' },
    { label: '+7d', dateWib: nextWeekWib, testId: 'calendar-quick-nextweek' },
    { label: '+1 mo', dateWib: nextMonthWib, testId: 'calendar-quick-nextmonth' },
  ].filter((q) => q.dateWib >= minDateWib && q.dateWib <= maxDateWib);

  return (
    <div
      className="rounded-[18px] border border-neutral-200 bg-cloud-50/75 p-3.5 sm:p-4"
      data-testid="booking-calendar"
    >
      {/* Month & Year Selectors + Prev/Next Controls */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <select
            aria-label="Select month"
            data-testid="calendar-month-select"
            value={viewMonth.month}
            onChange={(e) => handleMonthDropdownChange(Number(e.target.value))}
            className="h-8 min-w-0 flex-1 rounded-[9px] border border-neutral-200 bg-neutral-0 px-2 text-xs font-extrabold text-navy-900 transition-colors hover:border-navy-700 focus-visible:border-navy-800 sm:h-9 sm:px-2.5 sm:text-[13px] cursor-pointer"
          >
            {availableMonths.map((m) => (
              <option key={m.month} value={m.month}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Select year"
            data-testid="calendar-year-select"
            value={viewMonth.year}
            onChange={(e) => handleYearDropdownChange(Number(e.target.value))}
            className="h-8 w-[68px] shrink-0 rounded-[9px] border border-neutral-200 bg-neutral-0 px-1.5 font-lab text-xs font-extrabold text-navy-900 transition-colors hover:border-navy-700 focus-visible:border-navy-800 sm:h-9 sm:w-[74px] sm:px-2 cursor-pointer"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={!grid.canGoPrev}
            onClick={() => handleStepMonth(-1)}
            aria-label="Previous month"
            data-testid="calendar-prev-month"
            className="flex h-8 w-8 items-center justify-center rounded-[9px] border border-neutral-200 bg-neutral-0 text-navy-900 transition-colors hover:border-navy-700 hover:bg-mist-100 disabled:cursor-not-allowed disabled:opacity-35 sm:h-9 sm:w-9 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!grid.canGoNext}
            onClick={() => handleStepMonth(1)}
            aria-label="Next month"
            data-testid="calendar-next-month"
            className="flex h-8 w-8 items-center justify-center rounded-[9px] border border-neutral-200 bg-neutral-0 text-navy-900 transition-colors hover:border-navy-700 hover:bg-mist-100 disabled:cursor-not-allowed disabled:opacity-35 sm:h-9 sm:w-9 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Type exact Day / Month / Year (DD / MM / YYYY) */}
      <form onSubmit={handleTypedJump} className="mt-2.5">
        <div className="flex items-center gap-1 rounded-[10px] border border-neutral-200 bg-neutral-0 p-1 transition-colors focus-within:border-navy-800 focus-within:ring-2 focus-within:ring-signal-500/35">
          <input
            type="text"
            inputMode="numeric"
            maxLength={2}
            placeholder="DD"
            aria-label="Day (DD)"
            data-testid="calendar-input-day"
            value={currentInputs.day}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => updateTypedField('day', e.target.value)}
            className="h-8 w-9 rounded-[7px] bg-cloud-50 text-center font-lab text-xs font-bold text-navy-900 outline-none focus:bg-signal-100/60"
          />
          <span className="font-lab text-xs font-bold text-neutral-400" aria-hidden="true">
            /
          </span>
          <input
            ref={monthInputRef}
            type="text"
            inputMode="numeric"
            maxLength={2}
            placeholder="MM"
            aria-label="Month (MM)"
            data-testid="calendar-input-month"
            value={currentInputs.month}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => updateTypedField('month', e.target.value)}
            className="h-8 w-9 rounded-[7px] bg-cloud-50 text-center font-lab text-xs font-bold text-navy-900 outline-none focus:bg-signal-100/60"
          />
          <span className="font-lab text-xs font-bold text-neutral-400" aria-hidden="true">
            /
          </span>
          <input
            ref={yearInputRef}
            type="text"
            inputMode="numeric"
            maxLength={4}
            placeholder="YYYY"
            aria-label="Year (YYYY)"
            data-testid="calendar-input-year"
            value={currentInputs.year}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => updateTypedField('year', e.target.value)}
            className="h-8 min-w-0 flex-1 rounded-[7px] bg-cloud-50 text-center font-lab text-xs font-bold text-navy-900 outline-none focus:bg-signal-100/60"
          />
          <button
            type="submit"
            data-testid="calendar-jump-submit"
            className="h-8 shrink-0 rounded-[7px] bg-navy-900 px-2.5 text-[11px] font-bold text-neutral-0 transition-colors hover:bg-navy-800 cursor-pointer"
          >
            Go
          </button>
        </div>
        {typedError ? (
          <p
            role="alert"
            data-testid="calendar-typed-error"
            className="mt-1.5 text-[11px] font-semibold text-danger"
          >
            {typedError}
          </p>
        ) : null}
      </form>

      {/* 1-Tap Quick Shortcuts (Mobile + Desktop friendly) */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {quickDates.map((q) => {
          const active = selectedDateWib === q.dateWib;
          return (
            <button
              key={q.dateWib}
              type="button"
              onClick={() => handleSelect(q.dateWib)}
              data-testid={q.testId}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'border-signal-500 bg-signal-100 text-ink'
                  : 'border-neutral-200 bg-neutral-0 text-slate-500 hover:border-navy-700 hover:text-navy-900'
              }`}
            >
              {q.label}
            </button>
          );
        })}
      </div>

      {/* Weekday Column Headers (Mon - Sun) */}
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {CALENDAR_WEEKDAYS_MON_FIRST.map((day, idx) => (
          <div
            key={day}
            className={`py-1 font-lab text-[10px] font-bold uppercase tracking-wider ${
              idx >= 5 ? 'text-steel-600/80' : 'text-slate-500'
            }`}
          >
            {day}
          </div>
        ))}
      </div>

      {/* 7-Column Calendar Day Grid */}
      <div
        role="grid"
        aria-label={`Select booking date in ${grid.monthLabel} (WIB)`}
        className="mt-1 grid grid-cols-7 gap-1"
      >
        {grid.cells.map((cell) => {
          const isSelected = cell.dateWib === selectedDateWib;
          const markedHours = markedDates?.[cell.dateWib] ?? 0;
          const hasPickedHours = markedHours > 0;
          const readableLabel = formatDateWibReadable(cell.dateWib);

          return (
            <button
              key={cell.dateWib}
              type="button"
              disabled={!cell.isSelectable}
              onClick={() => handleSelect(cell.dateWib)}
              aria-label={`${readableLabel}${cell.isToday ? ' (Today, WIB)' : ''}${hasPickedHours ? ` (${markedHours}h selected)` : ''}`}
              aria-pressed={isSelected}
              aria-current={cell.isToday ? 'date' : undefined}
              data-testid={`date-cell-${cell.dateWib}`}
              data-selected={isSelected ? 'true' : 'false'}
              data-marked={hasPickedHours ? 'true' : 'false'}
              className={`relative flex min-h-[44px] w-full flex-col items-center justify-center rounded-[10px] border text-xs font-bold transition-all sm:min-h-[38px] ${
                isSelected
                  ? 'border-signal-500 bg-navy-900 text-neutral-0 shadow-xs ring-2 ring-signal-500/40 cursor-pointer'
                  : cell.isSelectable
                    ? hasPickedHours
                      ? 'border-signal-500 bg-signal-100/85 text-ink hover:bg-signal-100 cursor-pointer'
                      : cell.inCurrentMonth
                        ? 'border-transparent bg-neutral-0 text-navy-900 hover:border-signal-500 hover:bg-signal-100/75 cursor-pointer'
                        : 'border-transparent bg-neutral-0/55 text-slate-500 hover:border-signal-500 hover:bg-signal-100/60 hover:text-navy-900 cursor-pointer'
                    : 'border-transparent bg-transparent text-neutral-400/70 line-through decoration-neutral-300/70 cursor-not-allowed'
              }`}
            >
              <span className="font-lab text-[13px] leading-none">{cell.dayNumber}</span>
              {hasPickedHours ? (
                <span
                  className={`mt-0.5 font-lab text-[9px] font-extrabold leading-none ${
                    isSelected ? 'text-signal-500' : 'text-ink'
                  }`}
                >
                  {markedHours}h
                </span>
              ) : cell.isToday ? (
                <span
                  aria-hidden="true"
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${
                    isSelected ? 'bg-signal-500' : 'bg-signal-600'
                  }`}
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Subtle Footer Legend */}
      <div className="mt-3 flex items-center justify-between border-t border-neutral-200/80 pt-2.5 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-signal-600" />
          Today (WIB)
        </span>
        <span className="font-lab text-[10px] font-semibold text-steel-600">
          Up to 12 months ahead
        </span>
      </div>
    </div>
  );
}
