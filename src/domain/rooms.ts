import type { Room, RoomType } from '@/domain/schemas';

export const ROOM_PRESET_IMAGES: Record<
  Room['imageVariant'],
  { src: string; label: string; subtitle: string }
> = {
  focus: {
    src: '/images/rooms/focus.svg',
    label: 'Focus Pod',
    subtitle: '2-pax acoustic blueprint',
  },
  huddle: {
    src: '/images/rooms/huddle.svg',
    label: 'Huddle Studio',
    subtitle: '4-pax sprint room',
  },
  boardroom: {
    src: '/images/rooms/boardroom.svg',
    label: 'Executive Boardroom',
    subtitle: '8-pax flagship suite',
  },
  theater: {
    src: '/images/rooms/theater.svg',
    label: 'Pitch Theater',
    subtitle: '16-pax presentation room',
  },
  event: {
    src: '/images/rooms/event.svg',
    label: 'Event Lab 40',
    subtitle: '40-pax launch venue',
  },
};

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  focus_pod: 'Focus Pod (2 pax)',
  huddle: 'Huddle Room (4 pax)',
  boardroom: 'Boardroom (8 pax)',
  pitch_theater: 'Pitch Theater (16 pax)',
  event_lab: 'Event Lab (40 pax)',
};

export const ROOM_TYPE_DEFAULT_VARIANT: Record<RoomType, Room['imageVariant']> = {
  focus_pod: 'focus',
  huddle: 'huddle',
  boardroom: 'boardroom',
  pitch_theater: 'theater',
  event_lab: 'event',
};

export const COMMON_ROOM_AMENITIES = [
  '1 Gbps Fiber Wi-Fi',
  '75" 4K Display',
  '55" 4K Display',
  'Poly Studio Video Bar',
  'Logitech Rally Bar',
  'Glass Whiteboard',
  'Acoustic Soundproofing',
  'Tabletop Power Pods',
  'Complimentary Brewed Coffee',
  'Lobby Reception',
  'Skyline Views',
  'Wireless Clicker & Mic',
] as const;

export function resolveRoomImageSrc(
  room: Pick<Room, 'imageVariant' | 'imageUrl'>,
): string {
  const custom = room.imageUrl?.trim();
  if (custom) return custom;
  return ROOM_PRESET_IMAGES[room.imageVariant]?.src ?? ROOM_PRESET_IMAGES.boardroom.src;
}

export function isCustomImageSrc(src: string): boolean {
  return src.startsWith('data:image/') || src.startsWith('http://') || src.startsWith('https://');
}

export function slugifyRoomName(hubShort: string, name: string): string {
  const raw = `${hubShort}-${name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return raw || 'meeting-room';
}

