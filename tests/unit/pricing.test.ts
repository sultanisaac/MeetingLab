import { describe, expect, it } from 'vitest';
import {
  calculatePlanCheckoutPrice,
  calculatePlanProration,
  calculateRoomBookingPrice,
  getMemberHourlyRateIdr,
  getYearlyPlanPriceIdr,
} from '@/domain/pricing';
import { formatIDR } from '@/domain/format';

describe('Pricing & Tax Domain Logic', () => {
  it('computes 20% member discount accurately for every room tier', () => {
    expect(getMemberHourlyRateIdr(90_000)).toBe(72_000);
    expect(getMemberHourlyRateIdr(150_000)).toBe(120_000);
    expect(getMemberHourlyRateIdr(275_000)).toBe(220_000);
    expect(getMemberHourlyRateIdr(450_000)).toBe(360_000);
    expect(getMemberHourlyRateIdr(950_000)).toBe(760_000);
  });

  it('calculates guest booking with per-pax & flat add-ons and 11% PPN', () => {
    const result = calculateRoomBookingPrice({
      hourlyRateIdr: 275_000,
      durationMinutes: 120, // 2h -> 550,000
      attendees: 6,
      isMember: false,
      addOns: [
        { addOnId: 'coffee_snacks' }, // 6 * 45,000 = 270,000
        { addOnId: 'vc_kit' }, // 120,000
      ],
    });

    expect(result.roomBaseSubtotalIdr).toBe(550_000);
    expect(result.memberDiscountIdr).toBe(0);
    expect(result.addOnsTotalIdr).toBe(390_000);
    expect(result.subtotalBeforeTaxIdr).toBe(940_000);
    expect(result.taxIdr).toBe(Math.round(940_000 * 0.11)); // 103,400
    expect(result.totalIdr).toBe(1_043_400);
    expect(result.fullyCoveredByQuota).toBe(false);
  });

  it('applies member 20% discount + partial quota deduction correctly', () => {
    const result = calculateRoomBookingPrice({
      hourlyRateIdr: 275_000, // member rate = 220,000/h
      durationMinutes: 180, // 3h -> 660,000 member subtotal
      attendees: 5,
      isMember: true,
      requestedQuotaHours: 2,
      availableQuotaHours: 3.5,
    });

    expect(result.effectiveHourlyRateIdr).toBe(220_000);
    expect(result.memberDiscountIdr).toBe(165_000);
    expect(result.quotaHoursApplied).toBe(2);
    expect(result.quotaDiscountIdr).toBe(440_000);
    expect(result.roomChargeableIdr).toBe(220_000);
    expect(result.taxIdr).toBe(24_200);
    expect(result.totalIdr).toBe(244_200);
  });

  it('marks booking as fullyCoveredByQuota when quota covers full room cost and no paid add-ons', () => {
    const result = calculateRoomBookingPrice({
      hourlyRateIdr: 150_000,
      durationMinutes: 90, // 1.5h
      attendees: 3,
      isMember: true,
      requestedQuotaHours: 2, // capped to duration 1.5h
      availableQuotaHours: 3.5,
    });

    expect(result.quotaHoursApplied).toBe(1.5);
    expect(result.totalIdr).toBe(0);
    expect(result.fullyCoveredByQuota).toBe(true);
  });

  it('computes yearly plan pricing (2 months free) and checkout PPN', () => {
    expect(getYearlyPlanPriceIdr(650_000)).toBe(6_500_000);

    const yearly = calculatePlanCheckoutPrice({
      planId: 'business',
      monthlyPriceIdr: 650_000,
      yearlyPriceIdr: 6_500_000,
      cycle: 'yearly',
    });

    expect(yearly.baseSubtotalIdr).toBe(6_500_000);
    expect(yearly.yearlySavingsIdr).toBe(1_300_000);
    expect(yearly.taxIdr).toBe(715_000);
    expect(yearly.totalIdr).toBe(7_215_000);
  });

  it('calculates mid-cycle upgrade and downgrade proration accurately', () => {
    const upgrade = calculatePlanProration({
      currentPeriodPriceIdr: 650_000,
      newPeriodPriceIdr: 1_250_000,
      totalPeriodDays: 30,
      remainingDays: 15,
    });
    expect(upgrade.isUpgrade).toBe(true);
    expect(upgrade.unusedCreditIdr).toBe(325_000);
    expect(upgrade.newPlanProratedCostIdr).toBe(625_000);
    expect(upgrade.netSubtotalIdr).toBe(300_000);
    expect(upgrade.taxIdr).toBe(33_000);
    expect(upgrade.netDueNowIdr).toBe(333_000);

    const downgrade = calculatePlanProration({
      currentPeriodPriceIdr: 1_250_000,
      newPeriodPriceIdr: 650_000,
      totalPeriodDays: 30,
      remainingDays: 15,
    });
    expect(downgrade.isUpgrade).toBe(false);
    expect(downgrade.netDueNowIdr).toBe(0);
    expect(downgrade.creditCarriedForwardIdr).toBe(300_000);
  });

  it('formats IDR with Indonesian dot thousand separators', () => {
    expect(formatIDR(550_000)).toBe('Rp 550.000');
    expect(formatIDR(12_500_000)).toBe('Rp 12.500.000');
  });
});

