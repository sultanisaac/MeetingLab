import type { MetadataRoute } from 'next';
import { getAppConfig } from '@/server/config';

export default function robots(): MetadataRoute.Robots {
  const { appUrl } = getAppConfig();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/portal/', '/admin/', '/api/', '/pay/'],
      },
    ],
    sitemap: `${appUrl}/sitemap.xml`,
  };
}

