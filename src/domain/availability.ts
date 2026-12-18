import {
  BUSINESS_CLOSE_MINUTE,
  BUSINESS_OPEN_MINUTE,
  MIN_BOOKING_MINUTES,
  SLOT_GRANULARITY_MINUTES,
} from './constants';
import { getJakartaNowParts, minutesToTime } from './format';

export type SlotStatus = 'available' | 'booked' | 'held' | 'blocked' | 'past';

export interface DailySlotCell {
  /** Start minute from midnight WIB, e.g. 480 for 08:00 */
  startMinute: number;
  /** End minute from midnight WIB, e.g. 510 for 08:30 */
  endMinute: number;
  /** "HH:mm" label, e.g. "08:00" */
  slotKey: string;
  status: SlotStatus;
  /** Present when status === 'held' so the current user knows it's their own hold */
  heldByUserId?: string;
}

export interface OccupiedRange {
  startMinute: number;
  endMinute: number;
}

export interface ActiveHoldSlot {
  slotKey: string;
  userId: string;
}

/**
 * Generates all 30-minute slot keys between BUSINESS_OPEN_MINUTE (08:00) and BUSINESS_CLOSE_MINUTE (20:00).
 * That yields 24 slots: 08:00, 08:30, ..., 19:30.
 */
export function getAllDailySlotMinutes(): number[] {
  const slots: number[] = [];
  for (
    let m = BUSINESS_OPEN_MINUTE;
    m < BUSINESS_CLOSE_MINUTE;
    m += SLOT_GRANULARITY_MINUTES
  ) {
    slots.push(m);
  }
  return slots;
}

/** Returns the exact list of 30-min slot keys covered by [startMinute, endMinute) */
export function rangeToSlotKeys(startMinute: number, endMinute: number): string[] {
  const keys: string[] = [];
  for (let m = startMinute; m < endMinute; m += SLOT_GRANULARITY_MINUTES) {
    keys.push(minutesToTime(m));
  }
  return keys;
}

/**
 * Computes the availability state for every 30-minute slot of a given room on a given WIB date.
 */
export function computeDailyAvailability(params: {
  dateWib: string;
  bookedRanges: OccupiedRange[];
  activeHolds: ActiveHoldSlot[];
  blockedSlots?: string[];
  now?: Date;
  currentUserId?: string;
}): DailySlotCell[] {
  const nowParts = getJakartaNowParts(params.now);
  const isPastDay = params.dateWib < nowParts.dateWib;
  const isToday = params.dateWib === nowParts.dateWib;

  const holdMap = new Map<string, string>();
  for (const hold of params.activeHolds) {
    holdMap.set(hold.slotKey, hold.userId);
  }
  const blockedSet = new Set(params.blockedSlots ?? []);

  return getAllDailySlotMinutes().map((startMinute) => {
    const endMinute = startMinute + SLOT_GRANULARITY_MINUTES;
    const slotKey = minutesToTime(startMinute);

    if (isPastDay || (isToday && startMinute <= nowParts.minuteOfDay)) {
      return { startMinute, endMinute, slotKey, status: 'past' };
    }

    if (blockedSet.has(slotKey)) {
      return { startMinute, endMinute, slotKey, status: 'blocked' };
    }

    const isBooked = params.bookedRanges.some(
      (range) => startMinute < range.endMinute && endMinute > range.startMinute,
    );
    if (isBooked) {
      return { startMinute, endMinute, slotKey, status: 'booked' };
    }

    const holdOwner = holdMap.get(slotKey);
    if (holdOwner && holdOwner !== params.currentUserId) {
      return {
        startMinute,
        endMinute,
        slotKey,
        status: 'held',
        heldByUserId: holdOwner,
      };
    }

    return {
      startMinute,
      endMinute,
      slotKey,
      status: 'available',
      ...(holdOwner ? { heldByUserId: holdOwner } : {}),
    };
  });
}

export interface SelectionValidationResult {
  valid: boolean;
  reason?: string;
  startMinute?: number;
  endMinute?: number;
  durationMinutes?: number;
  slotKeys?: string[];
}

/**
 * Validates that a set of selected 30-min start minutes forms a contiguous,
 * bookable block of at least 1 hour (60 minutes) within business hours.
 */
export function validateContiguousSelection(
  selectedStartMinutes: number[],
  availability: DailySlotCell[],
): SelectionValidationResult {
  if (selectedStartMinutes.length === 0) {
    return { valid: false, reason: 'Select at least 1 hour (two 30-minute slots).' };
  }

  const sorted = [...new Set(selectedStartMinutes)].sort((a, b) => a - b);
  const startMinute = sorted[0];
  const lastStart = sorted[sorted.length - 1];
  const endMinute = lastStart + SLOT_GRANULARITY_MINUTES;
  const durationMinutes = sorted.length * SLOT_GRANULARITY_MINUTES;

  if (startMinute < BUSINESS_OPEN_MINUTE || endMinute > BUSINESS_CLOSE_MINUTE) {
    return { valid: false, reason: 'Selected time must be within 08:00–20:00 WIB.' };
  }

  // Check strict contiguity
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] - sorted[i - 1] !== SLOT_GRANULARITY_MINUTES) {
      return { valid: false, reason: 'Please select contiguous time slots without gaps.' };
    }
  }

  if (durationMinutes < MIN_BOOKING_MINUTES) {
    return { valid: false, reason: 'Minimum booking duration is 1 hour.' };
  }

  const slotLookup = new Map(availability.map((s) => [s.startMinute, s]));
  for (const m of sorted) {
    const cell = slotLookup.get(m);
    if (!cell || cell.status !== 'available') {
      return {
        valid: false,
        reason: `Slot ${minutesToTime(m)} WIB is no longer available.`,
      };
    }
  }

  return {
    valid: true,
    startMinute,
    endMinute,
    durationMinutes,
    slotKeys: sorted.map(minutesToTime),
  };
}

/** Finds the next available 1-hour window label for a room today, e.g. "14:00–15:00 WIB" */
export function findNextAvailableHourLabel(availability: DailySlotCell[]): string | null {
  for (let i = 0; i < availability.length - 1; i += 1) {
    const first = availability[i];
    const second = availability[i + 1];
    if (
      first.status === 'available' &&
      second.status === 'available' &&
      second.startMinute - first.startMinute === SLOT_GRANULARITY_MINUTES
    ) {
      return `${minutesToTime(first.startMinute)}–${minutesToTime(second.endMinute)} WIB`;
    }
  }
  return null;
}

/** Checks if a room is bookable right now (next upcoming 1-hour slot within 60 mins) */
export function isRoomAvailableNow(availability: DailySlotCell[], now: Date = new Date()): boolean {
  const { minuteOfDay } = getJakartaNowParts(now);
  for (let i = 0; i < availability.length - 1; i += 1) {
    const first = availability[i];
    const second = availability[i + 1];
    if (
      first.status === 'available' &&
      second.status === 'available' &&
      first.startMinute >= minuteOfDay &&
      first.startMinute <= minuteOfDay + 90
    ) {
      return true;
    }
  }
  return false;
}

