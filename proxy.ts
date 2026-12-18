import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  SUPPORTED_BOARDS,
  normalizeBoardId,
  normalizeClassRoman,
} from '@/lib/boardCatalog';

const SUPPORTED_BOARD_IDS = new Set(SUPPORTED_BOARDS.map((b) => b.id));

const SUBJECT_SLUG_ALIASES: Record<string, string> = {
  islamiat: 'islamiyat',
  english: 'english-compulsory',
  urdu: 'urdu-compulsory',
};

// Only cache public document navigations in the browser. Flight responses,
// signed-in requests, server actions and APIs keep their normal policies.
function browserPage(request: NextRequest, response: NextResponse, seconds: number) {
  if (process.env.NODE_ENV === 'production' && request.method === 'GET' &&
      request.headers.get('sec-fetch-dest') === 'document' &&
      request.headers.get('accept')?.includes('text/html') &&
      !request.headers.has('rsc') && !request.headers.has('next-router-prefetch') &&
      !request.headers.has('authorization') && !request.cookies.has('mcqs_session')) {
    response.headers.set('Cache-Control', 'private, max-age=' + seconds + ', must-revalidate');
  }
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (/^\/api\/materials\/[^/]+\/original$/.test(pathname)) {
    const response = NextResponse.next();
    response.headers.set('X-Robots-Tag', 'noindex, follow');
    return response;
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // Public HTML is keyed by path. Keep PDF-only requests on the dynamic route.
  if (/^\/past-papers\/[A-Za-z0-9_-]+$/.test(pathname) && !request.nextUrl.searchParams.has('view')) {
    const target = request.nextUrl.clone();
    target.pathname += '/digital';
    return browserPage(request, NextResponse.rewrite(target), 3600);
  }

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) {
    return browserPage(request, NextResponse.next(), 300);
  }

  const canonicalBoard = normalizeBoardId(segments[0]);
  if (!SUPPORTED_BOARD_IDS.has(canonicalBoard)) {
    return NextResponse.next();
  }

  const nextSegments = [...segments];
  let changed = false;

  if (nextSegments[0] !== canonicalBoard) {
    nextSegments[0] = canonicalBoard;
    changed = true;
  }

  if (nextSegments.length >= 2) {
    const canonicalClass = normalizeClassRoman(nextSegments[1]);
    if (canonicalClass && nextSegments[1] !== canonicalClass) {
      nextSegments[1] = canonicalClass;
      changed = true;
    }
  }

  if (nextSegments.length >= 3) {
    const lowerSubject = nextSegments[2].toLowerCase();
    const mappedSubject = SUBJECT_SLUG_ALIASES[lowerSubject] ?? lowerSubject;
    if (nextSegments[2] !== mappedSubject) {
      nextSegments[2] = mappedSubject;
      changed = true;
    }
  }

  if (nextSegments.length >= 4 && nextSegments[3].toLowerCase() === 'past-papers') {
    nextSegments[3] = 'pastpapers';
    changed = true;
  }

  if (changed) {
    const target = request.nextUrl.clone();
    target.pathname = `/${nextSegments.join('/')}`;
    return NextResponse.redirect(target, 308);
  }

  if (/^\/akueb\/(IX|X)\/urdu-compulsory\/syllabus$/.test(pathname) && request.nextUrl.searchParams.has('source')) {
    const target = request.nextUrl.clone();
    target.pathname += '/selected';
    return NextResponse.rewrite(target);
  }

  // Preserve bookmarked URLs while separating each bundled paper and language.
  const core = /^\/akueb\/(IX|X)\/(islamiyat|pakistan-studies)\/(pastpapers|model-papers)$/.exec(pathname);
  if (core) {
    const [, grade, subject, section] = core;
    const sources = request.nextUrl.searchParams.getAll('source');
    const prefix = (subject === 'islamiyat' ? 'i' : 'p') + grade;
    const kind = section === 'pastpapers' ? 'past' : 'model';
    if (sources.length === 1 && sources[0].startsWith(prefix + '-' + kind + '-') &&
        /^[ip]I?X-(past|model)-20[0-9]{2}-[12](-ur)?$/.test(sources[0])) {
      const target = request.nextUrl.clone();
      target.pathname = '/akueb/' + grade + '/' + subject + '/digital/' + sources[0];
      return browserPage(request, NextResponse.rewrite(target), 3600);
    }
  }

  if (/^\/akueb\/(IX|X|XI|XII)\/[a-z0-9-]+$/.test(pathname)) {
    return browserPage(request, NextResponse.next(), 900);
  }
  if (/^\/akueb\/(IX|X|XI|XII)\/[a-z0-9-]+\/(syllabus|chapter-notes|(?:mcqs\/chapter-wise|crqs|erqs|numericals)(?:\/[a-z0-9-]+)?)$/.test(pathname)) {
    return browserPage(request, NextResponse.next(), 3600);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|webp|gif|svg|pdf|css|js|mjs|woff2?|ico|map)$).*)',
  ],
};
