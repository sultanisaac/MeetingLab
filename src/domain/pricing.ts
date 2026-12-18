import {
  BOOKING_ADDONS,
  MEMBER_ROOM_DISCOUNT_RATE,
  PPN_RATE,
  YEARLY_BILLING_MONTHS,
} from './constants';

export interface SelectedAddOnInput {
  addOnId: string;
  quantity?: number;
}

export interface RoomBookingPriceInput {
  /** Base standard hourly rate in IDR */
  hourlyRateIdr: number;
  /** Duration in minutes (must be multiple of 30, >= 60) */
  durationMinutes: number;
  /** Number of attendees */
  attendees: number;
  /** Whether user belongs to an active Virtual Office plan (20% member rate) */
  isMember: boolean;
  /** How many included quota hours the tenant wants to apply */
  requestedQuotaHours?: number;
  /** Maximum quota hours the tenant actually has remaining this cycle */
  availableQuotaHours?: number;
  /** Selected add-ons */
  addOns?: SelectedAddOnInput[];
  /** Override PPN tax rate (defaults to PPN_RATE = 0.11) */
  ppnRate?: number;
}

export interface PricedAddOnLine {
  addOnId: string;
  name: string;
  unit: 'per_pax' | 'flat';
  unitPriceIdr: number;
  quantity: number;
  totalIdr: number;
}

export interface RoomBookingPriceBreakdown {
  durationHours: number;
  standardHourlyRateIdr: number;
  effectiveHourlyRateIdr: number;
  roomBaseSubtotalIdr: number;
  memberDiscountIdr: number;
  roomAfterMemberDiscountIdr: number;
  quotaHoursApplied: number;
  quotaDiscountIdr: number;
  roomChargeableIdr: number;
  addOnLines: PricedAddOnLine[];
  addOnsTotalIdr: number;
  subtotalBeforeTaxIdr: number;
  ppnRate: number;
  taxIdr: number;
  totalIdr: number;
  fullyCoveredByQuota: boolean;
}

/** Computes the 20%-off member hourly rate (rounded to nearest 1,000 IDR or exact integer) */
export function getMemberHourlyRateIdr(standardHourlyRateIdr: number): number {
  return Math.round(standardHourlyRateIdr * (1 - MEMBER_ROOM_DISCOUNT_RATE));
}

/** Computes yearly subscription price (2 months free = 10x monthly) */
export function getYearlyPlanPriceIdr(monthlyPriceIdr: number): number {
  return monthlyPriceIdr * YEARLY_BILLING_MONTHS;
}

/**
 * Pure room booking price calculator:
 * - Applies 20% member discount for active Virtual Office tenants.
 * - Deducts applied quota hours up to min(durationHours, availableQuotaHours).
 * - Adds per-pax and flat add-ons.
 * - Applies PPN (default 11%) to taxable subtotal.
 */
export function calculateRoomBookingPrice(
  input: RoomBookingPriceInput,
): RoomBookingPriceBreakdown {
  const durationHours = Math.max(0, input.durationMinutes / 60);
  const ppnRate = input.ppnRate ?? PPN_RATE;
  const standardHourlyRateIdr = Math.round(input.hourlyRateIdr);
  const effectiveHourlyRateIdr = input.isMember
    ? getMemberHourlyRateIdr(standardHourlyRateIdr)
    : standardHourlyRateIdr;

  const roomBaseSubtotalIdr = Math.round(standardHourlyRateIdr * durationHours);
  const roomAfterMemberDiscountIdr = Math.round(effectiveHourlyRateIdr * durationHours);
  const memberDiscountIdr = roomBaseSubtotalIdr - roomAfterMemberDiscountIdr;

  const maxQuotaApplicable = Math.min(
    durationHours,
    Math.max(0, input.availableQuotaHours ?? 0),
  );
  const requestedQuota = Math.max(0, input.requestedQuotaHours ?? 0);
  // Snap quota usage to 0.5h increments
  const quotaHoursApplied =
    Math.floor(Math.min(requestedQuota, maxQuotaApplicable) * 2) / 2;

  const quotaDiscountIdr = Math.round(quotaHoursApplied * effectiveHourlyRateIdr);
  const roomChargeableIdr = Math.max(0, roomAfterMemberDiscountIdr - quotaDiscountIdr);

  const addOnLines: PricedAddOnLine[] = [];
  for (const selected of input.addOns ?? []) {
    const catalog = BOOKING_ADDONS.find((item) => item.id === selected.addOnId);
    if (!catalog) continue;
    const qty =
      catalog.unit === 'per_pax'
        ? Math.max(1, selected.quantity ?? input.attendees)
        : Math.max(1, selected.quantity ?? 1);
    addOnLines.push({
      addOnId: catalog.id,
      name: catalog.name,
      unit: catalog.unit,
      unitPriceIdr: catalog.priceIdr,
      quantity: qty,
      totalIdr: catalog.priceIdr * qty,
    });
  }

  const addOnsTotalIdr = addOnLines.reduce((sum, line) => sum + line.totalIdr, 0);
  const subtotalBeforeTaxIdr = roomChargeableIdr + addOnsTotalIdr;
  const taxIdr = Math.round(subtotalBeforeTaxIdr * ppnRate);
  const totalIdr = subtotalBeforeTaxIdr + taxIdr;

  return {
    durationHours,
    standardHourlyRateIdr,
    effectiveHourlyRateIdr,
    roomBaseSubtotalIdr,
    memberDiscountIdr,
    roomAfterMemberDiscountIdr,
    quotaHoursApplied,
    quotaDiscountIdr,
    roomChargeableIdr,
    addOnLines,
    addOnsTotalIdr,
    subtotalBeforeTaxIdr,
    ppnRate,
    taxIdr,
    totalIdr,
    fullyCoveredByQuota: totalIdr === 0 && quotaHoursApplied > 0,
  };
}

export interface PlanCheckoutPriceBreakdown {
  planId: string;
  cycle: 'monthly' | 'yearly';
  baseSubtotalIdr: number;
  yearlySavingsIdr: number;
  ppnRate: number;
  taxIdr: number;
  totalIdr: number;
}

export function calculatePlanCheckoutPrice(params: {
  planId: string;
  monthlyPriceIdr: number;
  yearlyPriceIdr: number;
  cycle: 'monthly' | 'yearly';
  ppnRate?: number;
}): PlanCheckoutPriceBreakdown {
  const ppnRate = params.ppnRate ?? PPN_RATE;
  const baseSubtotalIdr =
    params.cycle === 'yearly' ? params.yearlyPriceIdr : params.monthlyPriceIdr;
  const yearlySavingsIdr =
    params.cycle === 'yearly'
      ? Math.max(0, params.monthlyPriceIdr * 12 - params.yearlyPriceIdr)
      : 0;
  const taxIdr = Math.round(baseSubtotalIdr * ppnRate);
  const totalIdr = baseSubtotalIdr + taxIdr;

  return {
    planId: params.planId,
    cycle: params.cycle,
    baseSubtotalIdr,
    yearlySavingsIdr,
    ppnRate,
    taxIdr,
    totalIdr,
  };
}

export interface ProrationPreview {
  currentPeriodRemainingDays: number;
  totalPeriodDays: number;
  unusedCreditIdr: number;
  newPlanProratedCostIdr: number;
  netSubtotalIdr: number;
  taxIdr: number;
  netDueNowIdr: number;
  isUpgrade: boolean;
  creditCarriedForwardIdr: number;
}

/**
 * Calculates proration when upgrading/downgrading plan or switching billing cycle mid-period.
 */
export function calculatePlanProration(params: {
  currentPeriodPriceIdr: number;
  newPeriodPriceIdr: number;
  totalPeriodDays: number;
  remainingDays: number;
  ppnRate?: number;
}): ProrationPreview {
  const ppnRate = params.ppnRate ?? PPN_RATE;
  const totalPeriodDays = Math.max(1, Math.round(params.totalPeriodDays));
  const remainingDays = Math.max(0, Math.min(totalPeriodDays, Math.round(params.remainingDays)));
  const ratio = remainingDays / totalPeriodDays;

  const unusedCreditIdr = Math.round(params.currentPeriodPriceIdr * ratio);
  const newPlanProratedCostIdr = Math.round(params.newPeriodPriceIdr * ratio);
  const rawDiff = newPlanProratedCostIdr - unusedCreditIdr;

  if (rawDiff >= 0) {
    const taxIdr = Math.round(rawDiff * ppnRate);
    return {
      currentPeriodRemainingDays: remainingDays,
      totalPeriodDays,
      unusedCreditIdr,
      newPlanProratedCostIdr,
      netSubtotalIdr: rawDiff,
      taxIdr,
      netDueNowIdr: rawDiff + taxIdr,
      isUpgrade: true,
      creditCarriedForwardIdr: 0,
    };
  }

  return {
    currentPeriodRemainingDays: remainingDays,
    totalPeriodDays,
    unusedCreditIdr,
    newPlanProratedCostIdr,
    netSubtotalIdr: 0,
    taxIdr: 0,
    netDueNowIdr: 0,
    isUpgrade: false,
    creditCarriedForwardIdr: Math.abs(rawDiff),
  };
}

