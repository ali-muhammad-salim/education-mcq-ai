import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePathMock = vi.hoisted(() => vi.fn());
const revalidateTagMock = vi.hoisted(() => vi.fn());

vi.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
  revalidateTag: revalidateTagMock,
}));

import {
  contentTags,
  revalidateContentImmediate,
  revalidateContentPublished,
} from '@/lib/cache-invalidation';

describe('Next.js 16 tag-based cache invalidation', () => {
  beforeEach(() => {
    revalidatePathMock.mockReset();
    revalidateTagMock.mockReset();
  });

  it('normalizes content tag builders deterministically', () => {
    expect(contentTags.board(' AKU-EB ')).toBe('content:board:aku-eb');
    expect(contentTags.subject('AKU-EB', 'IX', 'Computer Science')).toBe(
      'content:subject:aku-eb:ix:computer-science',
    );
    expect(contentTags.paper(' PHY-IX-2025-P1 ')).toBe(
      'content:paper:phy-ix-2025-p1',
    );
    expect(contentTags.material(' doc-123 ')).toBe('content:material:doc-123');
    expect(contentTags.study(' note-456 ')).toBe('content:study:note-456');
    expect(contentTags.nav('AKUEB')).toBe('content:nav:akueb');
  });

  it('calls revalidateTag(tag, "max") for published content updates and deduplicates tags', () => {
    revalidateContentPublished([
      contentTags.board('akueb'),
      contentTags.nav('akueb'),
      contentTags.board('akueb'),
      '   ',
    ]);

    expect(revalidatePathMock).toHaveBeenCalledWith('/past-papers/[id]/digital', 'page');
    expect(revalidatePathMock).toHaveBeenCalledWith('/[board]/[class]/[subject]', 'page');
    expect(revalidateTagMock).toHaveBeenCalledTimes(2);
    expect(revalidateTagMock).toHaveBeenNthCalledWith(1, 'content:board:akueb', 'max');
    expect(revalidateTagMock).toHaveBeenNthCalledWith(2, 'content:nav:akueb', 'max');
  });

  it('calls revalidateTag(tag, { expire: 0 }) for immediate answer-key / unpublish invalidations', () => {
    revalidateContentImmediate([
      contentTags.paper('PHY-IX-2025-P1'),
      contentTags.subject('akueb', 'IX', 'physics'),
      contentTags.paper('PHY-IX-2025-P1'),
    ]);

    expect(revalidatePathMock).toHaveBeenCalledWith('/past-papers/[id]/digital', 'page');
    expect(revalidatePathMock).toHaveBeenCalledWith('/[board]/[class]/[subject]', 'page');
    expect(revalidateTagMock).toHaveBeenCalledTimes(2);
    expect(revalidateTagMock).toHaveBeenNthCalledWith(1, 'content:paper:phy-ix-2025-p1', {
      expire: 0,
    });
    expect(revalidateTagMock).toHaveBeenNthCalledWith(2, 'content:subject:akueb:ix:physics', {
      expire: 0,
    });
  });

  it('safely swallows errors thrown outside a Next.js request context', () => {
    revalidateTagMock.mockImplementation(() => {
      throw new Error('Invariant: static generation store missing');
    });

    expect(() => revalidateContentPublished([contentTags.board('akueb')])).not.toThrow();
    expect(() => revalidateContentImmediate([contentTags.paper('PHY-IX-2025-P1')])).not.toThrow();
  });
});
