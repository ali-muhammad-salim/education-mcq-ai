import { after, type NextRequest } from 'next/server';
import { requireUser, rateLimit } from '@/lib/security';
import { apiError, privateJson } from '@/lib/api';
import { refreshPublicPages } from '@/lib/cache-invalidation';
import paths from '@/scripts/public-warm-paths.json';

export async function POST(req: NextRequest) {
  try {
    const admin = await requireUser(req, ['ADMIN']);
    await rateLimit('refresh-public-cache:' + admin.id, 3, 60);
    refreshPublicPages();
    // Rebuild popular pages after Next has committed the invalidations.
    // Never forward cookies, request headers or a caller-controlled host.
    after(async () => {
      const port = Number(process.env.PORT || 3000);
      for (const path of paths) {
        try {
          const response = await fetch('http://127.0.0.1:' + port + path, {
            cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
          });
          await response.arrayBuffer();
          if (!response.ok) console.warn('Cache warm failed', path, response.status);
        } catch {
          console.warn('Cache warm failed', path);
        }
      }
    });
    return privateJson({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
