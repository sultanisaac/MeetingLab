import type { MetadataRoute } from 'next';
import { getAppConfig } from '@/server/config';
import { SEED_ROOMS } from '@/server/seed/data';

export default function sitemap(): MetadataRoute.Sitemap {
  const { appUrl } = getAppConfig();
  const staticPaths = [
    '',
    '/virtual-office',
    '/rooms',
    '/pricing',
    '/locations',
    '/contact',
    '/book',
    '/terms',
    '/privacy',
  ];

  const now = new Date();
  return [
    ...staticPaths.map((p) => ({
      url: `${appUrl}${p}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: p === '' ? 1 : 0.8,
    })),
    ...SEED_ROOMS.map((room) => ({
      url: `${appUrl}/rooms/${room.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
  ];
}

