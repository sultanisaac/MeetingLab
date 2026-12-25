import { NextResponse, type NextRequest } from 'next/server';
import { computeDailyAvailability, findNextAvailableHourLabel } from '@/domain/availability';
import { getJakartaNowParts } from '@/domain/format';
import { getCurrentAuth } from '@/server/auth/session';
import { getRepositories } from '@/server/repositories';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const roomId = searchParams.get('roomId');
  const dateWib = searchParams.get('date') || getJakartaNowParts().dateWib;

  if (!roomId) {
    return NextResponse.json({ error: 'roomId is required' }, { status: 400 });
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateWib)) {
    return NextResponse.json({ error: 'Invalid date format (YYYY-MM-DD)' }, { status: 400 });
  }

  const [repos, auth] = await Promise.all([getRepositories(), getCurrentAuth()]);
  const room = await repos.rooms.findById(roomId);
  if (!room) {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  }

  const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
  const [bookings, holds, blockedSlots] = await Promise.all([
    repos.bookings.listByRoomAndDate(roomId, dateWib),
    repos.holds.listActiveSlotsForRoomDate(roomId, dateWib),
    repos.rooms.getBlockedSlots(roomId, dateWib),
  ]);

  const bookedRanges = bookings
    .filter((b) => activeStatuses.has(b.status))
    .map((b) => ({ startMinute: b.startMinute, endMinute: b.endMinute }));

  const slots = computeDailyAvailability({
    dateWib,
    bookedRanges,
    activeHolds: holds.map((h) => ({ slotKey: h.slotKey, userId: h.userId })),
    blockedSlots,
    currentUserId: auth?.user.id,
  });

  return NextResponse.json({
    roomId,
    dateWib,
    nextAvailableHour: findNextAvailableHourLabel(slots),
    slots,
  });
}

