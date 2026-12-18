import { describe, expect, it } from 'vitest';
import {
  computeDailyAvailability,
  findNextAvailableHourLabel,
  validateContiguousSelection,
} from '@/domain/availability';

describe('WIB Availability & Slot Selection', () => {
  it('marks past WIB slots, booked ranges, blocked slots, and other users holds accurately', () => {
    // 2026-12-20 10:15 WIB = 03:15 UTC
    const now = new Date('2026-12-20T03:15:00Z');
    const slots = computeDailyAvailability({
      dateWib: '2026-12-20',
      bookedRanges: [{ startMinute: 13 * 60, endMinute: 15 * 60 }], // 13:00-15:00
      activeHolds: [
        { slotKey: '11:00', userId: 'other-user' },
        { slotKey: '11:30', userId: 'other-user' },
        { slotKey: '15:00', userId: 'me' },
      ],
      blockedSlots: ['18:00', '18:30'],
      now,
      currentUserId: 'me',
    });

    expect(slots).toHaveLength(24); // 08:00..19:30
    expect(slots.find((s) => s.slotKey === '10:00')?.status).toBe('past');
    expect(slots.find((s) => s.slotKey === '10:30')?.status).toBe('available');
    expect(slots.find((s) => s.slotKey === '11:00')?.status).toBe('held');
    expect(slots.find((s) => s.slotKey === '13:00')?.status).toBe('booked');
    expect(slots.find((s) => s.slotKey === '14:30')?.status).toBe('booked');
    // Own hold remains selectable for the current user
    expect(slots.find((s) => s.slotKey === '15:00')?.status).toBe('available');
    expect(slots.find((s) => s.slotKey === '18:00')?.status).toBe('blocked');
  });

  it('rejects non-contiguous selections or < 1 hour bookings', () => {
    const slots = computeDailyAvailability({
      dateWib: '2026-12-25',
      bookedRanges: [],
      activeHolds: [],
      now: new Date('2026-12-20T03:00:00Z'),
    });

    // Only 30 mins
    const tooShort = validateContiguousSelection([600], slots);
    expect(tooShort.valid).toBe(false);

    // Gap between 10:00 and 11:00
    const gapped = validateContiguousSelection([600, 660], slots);
    expect(gapped.valid).toBe(false);

    // Valid 2-hour contiguous block 10:00–12:00
    const valid = validateContiguousSelection([600, 630, 660, 690], slots);
    expect(valid.valid).toBe(true);
    expect(valid.startMinute).toBe(600);
    expect(valid.endMinute).toBe(720);
    expect(valid.durationMinutes).toBe(120);
    expect(valid.slotKeys).toEqual(['10:00', '10:30', '11:00', '11:30']);
  });

  it('finds next contiguous 1-hour available slot label', () => {
    const slots = computeDailyAvailability({
      dateWib: '2026-12-25',
      bookedRanges: [{ startMinute: 8 * 60, endMinute: 10 * 60 }],
      activeHolds: [],
      now: new Date('2026-12-20T03:00:00Z'),
    });
    expect(findNextAvailableHourLabel(slots)).toBe('10:00–11:00 WIB');
  });
});

