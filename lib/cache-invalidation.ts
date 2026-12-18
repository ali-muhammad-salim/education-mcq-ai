import { revalidateTag } from 'next/cache';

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
  for (const tag of uniqueValidTags(tags)) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Safe no-op outside a Next.js request/cache context (e.g. CLI scripts or unit tests).
    }
  }
}
