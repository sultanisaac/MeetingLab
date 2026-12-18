import { NextResponse } from 'next/server';
import { generateBookingIcs } from '@/domain/ics';
import { formatTimeRangeWib } from '@/domain/format';
import { getRepositories } from '@/server/repositories';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const repos = await getRepositories();
  const booking = await repos.bookings.findById(id);
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const [room, location] = await Promise.all([
    repos.rooms.findById(booking.roomId),
    repos.locations.findById(booking.locationId),
  ]);

  const ics = generateBookingIcs({
    uid: booking.id,
    title: `${booking.title} — ${room?.name ?? 'MeetingLab Room'}`,
    description: `Booking Code: ${booking.bookingCode}\nRoom: ${room?.name ?? ''} (${room?.code ?? ''})\nSchedule: ${booking.dateWib} ${formatTimeRangeWib(booking.startMinute, booking.endMinute)}\nAttendees: ${booking.attendees}`,
    location: location
      ? `${location.name} — ${location.buildingName}, ${location.streetAddress}, ${location.city}`
      : 'MeetingLab Central Jakarta',
    dateWib: booking.dateWib,
    startMinute: booking.startMinute,
    endMinute: booking.endMinute,
  });

  return new NextResponse(ics, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="meetinglab-${booking.bookingCode.toLowerCase()}.ics"`,
    },
  });
}

