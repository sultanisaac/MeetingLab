import { describe, expect, it } from 'vitest';
import { calculateMonthlyQuotaSummary, isFreeCancellationEligible } from '@/domain/quota';

describe('Monthly Quota & Cancellation Policy', () => {
  it('computes included, used, remaining, and overage hours ignoring cancelled bookings', () => {
    const summary = calculateMonthlyQuotaSummary({
      monthKey: '2026-12',
      includedHours: 8,
      bookings: [
        { status: 'completed', dateWib: '2026-12-03', quotaHoursApplied: 2, durationMinutes: 120 },
        { status: 'confirmed', dateWib: '2026-12-10', quotaHoursApplied: 2.5, durationMinutes: 150 },
        { status: 'confirmed', dateWib: '2026-12-19', quotaHoursApplied: 0, durationMinutes: 120 },
        // Cancelled should be ignored
        { status: 'cancelled', dateWib: '2026-12-12', quotaHoursApplied: 3, durationMinutes: 180 },
        // Prior month should be ignored
        { status: 'completed', dateWib: '2026-11-28', quotaHoursApplied: 4, durationMinutes: 240 },
      ],
    });

    expect(summary.usedQuotaHours).toBe(4.5);
    expect(summary.remainingQuotaHours).toBe(3.5);
    expect(summary.totalBookedHours).toBe(6.5);
    expect(summary.overageHours).toBe(2);
    expect(summary.utilizationPercent).toBe(56);
  });

  it('enforces 24-hour free cancellation threshold', () => {
    const now = new Date('2026-12-18T10:00:00Z');
    expect(isFreeCancellationEligible(new Date('2026-12-19T10:00:00Z'), now)).toBe(true);
    expect(isFreeCancellationEligible(new Date('2026-12-19T09:30:00Z'), now)).toBe(false);
  });
});

