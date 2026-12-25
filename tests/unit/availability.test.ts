import { describe, expect, it } from 'vitest';
import {
  computeDailyAvailability,
  findNextAvailableHourLabel,
  formatSelectedBlocksWib,
  validateContiguousSelection,
  validateSlotSelection,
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
        { slotKey: '15:00', userId: 'me' },
      ],
      blockedSlots: ['18:00'],
      now,
      currentUserId: 'me',
    });

    expect(slots).toHaveLength(12); // 08:00..19:00 (1-hour blocks)
    expect(slots.find((s) => s.slotKey === '10:00')?.status).toBe('past');
    expect(slots.find((s) => s.slotKey === '11:00')?.status).toBe('held');
    expect(slots.find((s) => s.slotKey === '12:00')?.status).toBe('available');
    expect(slots.find((s) => s.slotKey === '13:00')?.status).toBe('booked');
    expect(slots.find((s) => s.slotKey === '14:00')?.status).toBe('booked');
    // Own hold remains selectable for the current user
    expect(slots.find((s) => s.slotKey === '15:00')?.status).toBe('available');
    expect(slots.find((s) => s.slotKey === '18:00')?.status).toBe('blocked');
  });

  it('rejects empty or non-contiguous selections and validates 1-hour minimum blocks', () => {
    const slots = computeDailyAvailability({
      dateWib: '2026-12-25',
      bookedRanges: [],
      activeHolds: [],
      now: new Date('2026-12-20T03:00:00Z'),
    });

    // Empty selection
    const empty = validateContiguousSelection([], slots);
    expect(empty.valid).toBe(false);

    // Gap between 10:00 and 12:00 (skipping 11:00)
    const gapped = validateContiguousSelection([600, 720], slots);
    expect(gapped.valid).toBe(false);

    // Valid 1-hour minimum block 10:00–11:00
    const oneHour = validateContiguousSelection([600], slots);
    expect(oneHour.valid).toBe(true);
    expect(oneHour.startMinute).toBe(600);
    expect(oneHour.endMinute).toBe(660);
    expect(oneHour.durationMinutes).toBe(60);
    expect(oneHour.slotKeys).toEqual(['10:00']);

    // Valid 2-hour contiguous block 10:00–12:00
    const valid = validateContiguousSelection([600, 660], slots);
    expect(valid.valid).toBe(true);
    expect(valid.startMinute).toBe(600);
    expect(valid.endMinute).toBe(720);
    expect(valid.durationMinutes).toBe(120);
    expect(valid.slotKeys).toEqual(['10:00', '11:00']);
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

  it('supports selecting 1 hour, nearest adjacent hours, or separate hours on the same day', () => {
    const slots = computeDailyAvailability({
      dateWib: '2026-12-25',
      bookedRanges: [{ startMinute: 12 * 60, endMinute: 13 * 60 }], // 12:00-13:00 booked
      activeHolds: [],
      now: new Date('2026-12-20T03:00:00Z'),
    });

    // Nearest/adjacent 2 hours: 08:00-09:00 + 09:00-10:00 -> merged to 1 block
    const adjacent = validateSlotSelection([8 * 60, 9 * 60], slots);
    expect(adjacent.valid).toBe(true);
    expect(adjacent.durationMinutes).toBe(120);
    expect(adjacent.blocks).toHaveLength(1);
    expect(formatSelectedBlocksWib(adjacent.blocks!)).toBe('08:00 - 10:00 WIB');

    // Different/separate hours on same day: 09:00-10:00 + 14:00-15:00 + 15:00-16:00 -> 2 blocks (3h total)
    const separate = validateSlotSelection([9 * 60, 14 * 60, 15 * 60], slots);
    expect(separate.valid).toBe(true);
    expect(separate.durationMinutes).toBe(180);
    expect(separate.slotKeys).toEqual(['09:00', '14:00', '15:00']);
    expect(separate.blocks).toHaveLength(2);
    expect(formatSelectedBlocksWib(separate.blocks!)).toBe('09:00 - 10:00, 14:00 - 16:00 WIB');

    // Selecting a booked hour still fails
    const conflict = validateSlotSelection([9 * 60, 12 * 60], slots);
    expect(conflict.valid).toBe(false);
  });
});

