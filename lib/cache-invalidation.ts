import { revalidatePath, revalidateTag } from 'next/cache';

function normalizeSegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const contentTags = {
  board: (board: string) => `content:board:${normalizeSegment(board)}`,
  subject: (board: string, classSlug: string, subject: string) =>
    `content:subject:${normalizeSegment(board)}:${normalizeSegment(classSlug)}:${normalizeSegment(subject)}`,
  paper: (code: string) => `content:paper:${normalizeSegment(code)}`,
  material: (id: string) => `content:material:${id.trim()}`,
  study: (id: string) => `content:study:${id.trim()}`,
  nav: (board: string) => `content:nav:${normalizeSegment(board)}`,
} as const;

// Public pages also read Prisma directly, so tag invalidation alone is insufficient.
const subjectRoot = '/[board]/[class]/[subject]';
const publicSections = [
  '', '/digital/[source]', '/syllabus', '/chapter-notes',
  '/mcqs/[category]', '/mcqs/[category]/[chapter]',
  '/crqs', '/crqs/[unit]', '/erqs', '/erqs/[unit]', '/numericals', '/numericals/[unit]',
];

// Throw on failure in the dashboard so the admin never sees a false success.
export function refreshPublicPages() {
  revalidatePath('/', 'page');
  revalidatePath('/past-papers/[id]/digital', 'page');
  for (const section of publicSections) revalidatePath(subjectRoot + section, 'page');
}

function refreshAfterUpdate() {
  try {
    refreshPublicPages();
  } catch (error) {
    console.warn('Public cache invalidation unavailable', error);
  }
}

function uniqueValidTags(tags: Iterable<string>): string[] {
  const out = new Set<string>();
  for (const raw of tags) {
    const tag = raw.trim();
    if (tag && tag.length <= 256) out.add(tag);
  }
  return [...out];
}

/**
 * Stale-while-revalidate invalidation for new/updated public content.
 * Uses Next.js 16 recommended `'max'` profile.
 */
export function revalidateContentPublished(tags: Iterable<string>): void {
  refreshAfterUpdate();
  for (const tag of uniqueValidTags(tags)) {
    try {
      revalidateTag(tag, 'max');
    } catch {
      // Safe no-op outside a Next.js request/cache context (e.g. CLI scripts or unit tests).
    }
  }
}

/**
 * Immediate expiration for answer-key corrections, withdrawals, or unpublishing.
 * Uses Next.js 16 `{ expire: 0 }` profile so stale content is never served.
 */
export function revalidateContentImmediate(tags: Iterable<string>): void {
  refreshAfterUpdate();
  for (const tag of uniqueValidTags(tags)) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Safe no-op outside a Next.js request/cache context (e.g. CLI scripts or unit tests).
    }
  }
}
