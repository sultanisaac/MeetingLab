import { describe, expect, it } from 'vitest';
import { generateBookingIcs } from '@/domain/ics';
import { getAppConfig } from '@/server/config';

describe('ICS Calendar Export & Zero-Config Environment', () => {
  it('generates RFC 5545 .ics calendar payload in UTC matching Asia/Jakarta WIB', () => {
    // 14:00-16:00 WIB on 2026-12-22 == 07:00-09:00 UTC
    const ics = generateBookingIcs({
      uid: 'bk-ics-test',
      title: 'Series A Board Review',
      description: 'Room MTG-KBS-03',
      location: 'MeetingLab Kebon Sirih, Jakarta Pusat',
      dateWib: '2026-12-22',
      startMinute: 14 * 60,
      endMinute: 16 * 60,
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART:20261222T070000Z');
    expect(ics).toContain('DTEND:20261222T090000Z');
    expect(ics).toContain('SUMMARY:Series A Board Review');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('defaults cleanly to zero-config memory & mock payment mode when env vars are unset', () => {
    const config = getAppConfig();
    expect(config.paymentMode).toBe('mock');
    expect(config.demoMode).toBe(true);
    expect(config.appUrl).toMatch(/^https?:\/\//);
  });
});

