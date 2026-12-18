export interface QuotaBookingEntry {
  status: string;
  dateWib: string;
  quotaHoursApplied: number;
  durationMinutes: number;
}

export interface MonthlyQuotaSummary {
  monthKey: string; // YYYY-MM
  includedHours: number;
  usedQuotaHours: number;
  remainingQuotaHours: number;
  totalBookedHours: number;
  overageHours: number;
  utilizationPercent: number;
}

/**
 * Aggregates included vs used meeting-room quota hours for a company in a given YYYY-MM month.
 * Cancelled and expired bookings do not consume quota.
 */
export function calculateMonthlyQuotaSummary(params: {
  monthKey: string;
  includedHours: number;
  bookings: QuotaBookingEntry[];
}): MonthlyQuotaSummary {
  const activeStatuses = new Set(['pending_payment', 'confirmed', 'checked_in', 'completed']);
  const relevant = params.bookings.filter(
    (b) => b.dateWib.startsWith(params.monthKey) && activeStatuses.has(b.status),
  );

  const usedQuotaRaw = relevant.reduce((sum, b) => sum + (b.quotaHoursApplied || 0), 0);
  const totalBookedRaw = relevant.reduce((sum, b) => sum + b.durationMinutes / 60, 0);

  const usedQuotaHours = Math.min(params.includedHours, Math.round(usedQuotaRaw * 10) / 10);
  const remainingQuotaHours = Math.max(
    0,
    Math.round((params.includedHours - usedQuotaHours) * 10) / 10,
  );
  const totalBookedHours = Math.round(totalBookedRaw * 10) / 10;
  const overageHours = Math.max(0, Math.round((totalBookedHours - usedQuotaHours) * 10) / 10);
  const utilizationPercent =
    params.includedHours > 0
      ? Math.min(100, Math.round((usedQuotaHours / params.includedHours) * 100))
      : 0;

  return {
    monthKey: params.monthKey,
    includedHours: params.includedHours,
    usedQuotaHours,
    remainingQuotaHours,
    totalBookedHours,
    overageHours,
    utilizationPercent,
  };
}

/** Calculates whether a booking is eligible for free cancellation (>= 24h before start) */
export function isFreeCancellationEligible(bookingStartUtc: Date, now: Date = new Date()): boolean {
  const diffHours = (bookingStartUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
  return diffHours >= 24;
}

