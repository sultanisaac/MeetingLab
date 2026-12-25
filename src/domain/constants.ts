export const APP_NAME = 'MeetingLab';
export const APP_TIMEZONE = 'Asia/Jakarta';
export const APP_LOCALE = 'id-ID';
export const CURRENCY_CODE = 'IDR';

/** Configurable Indonesian Value Added Tax (PPN), default 11% */
export const PPN_RATE = 0.11;

/** Member discount on meeting room hourly rates (20% off) */
export const MEMBER_ROOM_DISCOUNT_RATE = 0.2;

/** Yearly billing gives 2 months free (10x monthly price) */
export const YEARLY_BILLING_MONTHS = 10;

/** Booking schedule bounds in minutes from midnight (WIB) */
export const BUSINESS_OPEN_MINUTE = 8 * 60; // 08:00 WIB
export const BUSINESS_CLOSE_MINUTE = 20 * 60; // 20:00 WIB
export const SLOT_GRANULARITY_MINUTES = 60; // 1-hour blocks
export const MIN_BOOKING_MINUTES = 60; // 1 hour minimum
export const MAX_BOOKING_DAYS_AHEAD = 365; // 12 months ahead

/** Hold duration in seconds (10 minutes) */
export const SLOT_HOLD_TTL_SECONDS = 600;

/** Free cancellation window before meeting start (24 hours) */
export const FREE_CANCEL_HOURS = 24;

/** Mail forwarding fee via GoSend / Same-Day Courier in Jakarta (IDR) */
export const MAIL_FORWARDING_FEE_IDR = 35_000;

/** Session TTL in seconds (7 days) */
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const SESSION_COOKIE_NAME = 'ml_session';

/** Demo credentials */
export const DEMO_TENANT_EMAIL = 'tenant@meetinglab.demo';
export const DEMO_ADMIN_EMAIL = 'admin@meetinglab.demo';
export const DEMO_PASSWORD = 'demo1234';

/** Meeting booking add-ons */
export interface BookingAddOnCatalogItem {
  id: string;
  name: string;
  description: string;
  priceIdr: number;
  unit: 'per_pax' | 'flat';
}

export const BOOKING_ADDONS: readonly BookingAddOnCatalogItem[] = [
  {
    id: 'coffee_snacks',
    name: 'Artisan Coffee & Pastries',
    description: 'Freshly brewed Jakarta specialty coffee, tea service, and morning/afternoon bites.',
    priceIdr: 45_000,
    unit: 'per_pax',
  },
  {
    id: 'vc_kit',
    name: '4K Video Conference Kit',
    description: 'Wide-angle conference camera, tabletop array mic, and USB-C one-cable display link.',
    priceIdr: 120_000,
    unit: 'flat',
  },
  {
    id: 'printing_pack',
    name: 'Presentation Print Pack (50 pages)',
    description: 'Color laser handouts pre-printed and placed on the table before your guests arrive.',
    priceIdr: 75_000,
    unit: 'flat',
  },
  {
    id: 'whiteboard_kit',
    name: 'Workshop Whiteboard & Sticky Kit',
    description: 'Rolling magnetic glass board, fresh fine-tip markers, and sprint sticky note bundle.',
    priceIdr: 50_000,
    unit: 'flat',
  },
  {
    id: 'reception_greeting',
    name: 'VIP Receptionist Greeting',
    description: 'Dedicated lobby welcome sign with your company logo and escorted arrival for guests.',
    priceIdr: 85_000,
    unit: 'flat',
  },
] as const;

export const ROOM_TYPE_RATES: Record<
  'focus_pod' | 'huddle' | 'boardroom' | 'pitch_theater' | 'event_lab',
  { label: string; capacity: number; hourlyRateIdr: number }
> = {
  focus_pod: { label: 'Focus Pod', capacity: 2, hourlyRateIdr: 90_000 },
  huddle: { label: 'Huddle Room', capacity: 4, hourlyRateIdr: 150_000 },
  boardroom: { label: 'Boardroom', capacity: 8, hourlyRateIdr: 275_000 },
  pitch_theater: { label: 'Pitch Theater', capacity: 16, hourlyRateIdr: 450_000 },
  event_lab: { label: 'Event Lab', capacity: 40, hourlyRateIdr: 950_000 },
};

