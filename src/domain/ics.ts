import { wibDateTimeToUtc } from './format';

export interface IcsEventInput {
  uid: string;
  title: string;
  description: string;
  location: string;
  dateWib: string;
  startMinute: number;
  endMinute: number;
  organizerEmail?: string;
}

function formatUtcIcsDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/** Generates a standards-compliant RFC 5545 .ics calendar payload */
export function generateBookingIcs(input: IcsEventInput): string {
  const startUtc = wibDateTimeToUtc(input.dateWib, input.startMinute);
  const endUtc = wibDateTimeToUtc(input.dateWib, input.endMinute);
  const nowUtc = new Date();

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MeetingLab Jakarta//Booking Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${input.uid}@meetinglab.id`,
    `DTSTAMP:${formatUtcIcsDate(nowUtc)}`,
    `DTSTART:${formatUtcIcsDate(startUtc)}`,
    `DTEND:${formatUtcIcsDate(endUtc)}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
    `LOCATION:${escapeIcsText(input.location)}`,
    `ORGANIZER;CN=MeetingLab Jakarta:mailto:${input.organizerEmail ?? 'concierge@meetinglab.demo'}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

