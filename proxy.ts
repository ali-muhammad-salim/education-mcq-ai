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

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) {
    return NextResponse.next();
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

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|webp|gif|svg|pdf|css|js|mjs|woff2?|ico|map)$).*)',
  ],
};
