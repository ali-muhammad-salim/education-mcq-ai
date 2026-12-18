import type { MetadataRoute } from 'next';
import { siteOrigin } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/api/',
        '/account/',
        '/dashboard/',
        '/teacher/',
        '/upload/',
        '/quizzes/*/take',
        '/quizzes/*/results',
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
