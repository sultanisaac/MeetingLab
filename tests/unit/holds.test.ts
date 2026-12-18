import { describe, expect, it } from 'vitest';
import { createMemoryRepositories } from '@/server/repositories/store-memory';
import type { Booking } from '@/domain/schemas';

describe('Slot Hold & Atomic Booking Confirmation', () => {
  it('prevents double-booking via exclusive SET NX slot holds and releases on cancel/confirm', async () => {
    const repos = createMemoryRepositories(true);

    // User A acquires 14:00–16:00
    const holdA = await repos.holds.acquireSlots({
      holdId: 'hold-a',
      roomId: 'room-kbs-03',
      dateWib: '2026-12-22',
      slots: ['14:00', '14:30', '15:00', '15:30'],
      userId: 'user-a',
      ttlSeconds: 600,
    });
    expect(holdA.acquired).toBe(true);

    // User B tries overlapping 15:00–16:00 -> MUST FAIL
    const holdB = await repos.holds.acquireSlots({
      holdId: 'hold-b',
      roomId: 'room-kbs-03',
      dateWib: '2026-12-22',
      slots: ['15:00', '15:30'],
      userId: 'user-b',
      ttlSeconds: 600,
    });
    expect(holdB.acquired).toBe(false);
    expect(holdB.conflictingSlot).toBe('15:00');

    // Confirm User A booking atomically -> releases hold keys & prevents subsequent overlap
    const nowIso = new Date().toISOString();
    const bookingA: Booking = {
      id: 'bk-a',
      bookingCode: 'ML-BK-900001',
      roomId: 'room-kbs-03',
      locationId: 'loc-kebon-sirih',
      companyId: 'comp-nusantara',
      userId: 'user-a',
      bookerName: 'User A',
      bookerEmail: 'a@meetinglab.demo',
      dateWib: '2026-12-22',
      startMinute: 14 * 60,
      endMinute: 16 * 60,
      durationMinutes: 120,
      title: 'Board Sync',
      attendees: 6,
      guestEmails: [],
      addOns: [],
      quotaHoursApplied: 0,
      subtotalIdr: 550_000,
      memberDiscountIdr: 0,
      quotaDiscountIdr: 0,
      taxIdr: 60_500,
      totalIdr: 610_500,
      status: 'pending_payment',
      invoiceId: null,
      holdId: 'hold-a',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const confirmA = await repos.bookings.confirmAtomically({
      booking: bookingA,
      holdId: 'hold-a',
    });
    expect(confirmA.confirmed).toBe(true);
    expect(confirmA.booking?.status).toBe('confirmed');
    expect(await repos.holds.getHold('hold-a')).toBeNull();

    // User B tries to confirm overlapping booking directly -> MUST FAIL atomically
    const confirmB = await repos.bookings.confirmAtomically({
      booking: {
        ...bookingA,
        id: 'bk-b',
        bookingCode: 'ML-BK-900002',
        userId: 'user-b',
        startMinute: 15 * 60,
        endMinute: 17 * 60,
      },
    });
    expect(confirmB.confirmed).toBe(false);
  });
});

