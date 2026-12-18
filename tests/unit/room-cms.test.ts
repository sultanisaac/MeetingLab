import { describe, expect, it } from 'vitest';
import { adminRoomSaveInputSchema } from '@/domain/schemas';
import { resolveRoomImageSrc, slugifyRoomName } from '@/domain/rooms';

const validPayload = {
  locationId: 'loc-kebon-sirih',
  code: 'MTG-KBS-09',
  name: 'Boardroom C · Nusantara',
  type: 'boardroom' as const,
  capacity: 10,
  hourlyRateIdr: 320_000,
  description: 'Sunlit executive room overlooking Kebon Sirih with dual 4K screens.',
  amenities: ['1 Gbps Fiber Wi-Fi', '75" 4K Display'],
  rating: 4.9,
  reviewCount: 18,
  featuredBadge: 'Most Booked',
  imageVariant: 'boardroom' as const,
  imageUrl: '',
  active: true,
};

describe('Room CMS Validation & Image Resolution', () => {
  it('accepts preset, https:// URL, and compressed WebP/JPEG data URLs', () => {
    expect(adminRoomSaveInputSchema.safeParse(validPayload).success).toBe(true);
    expect(
      adminRoomSaveInputSchema.safeParse({
        ...validPayload,
        imageUrl: 'https://images.unsplash.com/photo-12345?w=800',
      }).success,
    ).toBe(true);
    expect(
      adminRoomSaveInputSchema.safeParse({
        ...validPayload,
        imageUrl: 'https://abc123.public.blob.vercel-storage.com/meetinglab/rooms/boardroom-b.webp',
      }).success,
    ).toBe(true);
    expect(
      adminRoomSaveInputSchema.safeParse({
        ...validPayload,
        imageUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
      }).success,
    ).toBe(true);
  });

  it('rejects unsafe image schemes (javascript:, svg+xml) and out-of-range ratings', () => {
    expect(
      adminRoomSaveInputSchema.safeParse({
        ...validPayload,
        imageUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false);
    expect(
      adminRoomSaveInputSchema.safeParse({
        ...validPayload,
        imageUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      }).success,
    ).toBe(false);
    expect(
      adminRoomSaveInputSchema.safeParse({
        ...validPayload,
        rating: 5.5,
      }).success,
    ).toBe(false);
  });

  it('resolves custom image URL first, falling back to preset SVG', () => {
    expect(
      resolveRoomImageSrc({ imageVariant: 'boardroom', imageUrl: 'https://example.com/a.jpg' }),
    ).toBe('https://example.com/a.jpg');
    expect(resolveRoomImageSrc({ imageVariant: 'theater', imageUrl: '' })).toBe(
      '/images/rooms/theater.svg',
    );
    expect(slugifyRoomName('Kebon Sirih', 'Boardroom C · Nusantara!')).toBe(
      'kebon-sirih-boardroom-c-nusantara',
    );
  });
});

