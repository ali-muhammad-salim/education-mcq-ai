import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';
import { canonicalUrl, isKnownSubjectSlug, serializeJsonLd } from '@/lib/seo';

describe('Next.js 16 proxy URL normalization & X-Robots-Tag', () => {
  it('308-redirects board, class-10, and hyphenated past-papers aliases while preserving query strings', () => {
    const req = new NextRequest(
      'https://riselearner.com/aku-eb/class-10/physics/past-papers?year=2024',
    );
    const res = proxy(req);
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe(
      'https://riselearner.com/akueb/X/physics/pastpapers?year=2024',
    );
  });

  it('308-redirects numeric class and subject spelling aliases', () => {
    const req = new NextRequest('https://riselearner.com/akueb/9/islamiat');
    const res = proxy(req);
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe(
      'https://riselearner.com/akueb/IX/islamiyat',
    );
  });

  it('308-redirects class-9..12 slugs to canonical Roman numerals', () => {
    const req = new NextRequest('https://riselearner.com/akueb/class-12/biology/past-papers');
    const res = proxy(req);
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe(
      'https://riselearner.com/akueb/XII/biology/pastpapers',
    );
  });

  it('passes through canonical URLs without redirect', () => {
    const req = new NextRequest('https://riselearner.com/akueb/X/physics/pastpapers');
    const res = proxy(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('attaches X-Robots-Tag: noindex, follow on /api/materials/:id/original', () => {
    const req = new NextRequest('https://riselearner.com/api/materials/123/original');
    const res = proxy(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-robots-tag')).toBe('noindex, follow');
  });
});

describe('SEO helpers (lib/seo.ts)', () => {
  it('canonicalUrl strips query parameters and hash fragments', () => {
    const url = canonicalUrl('/akueb/X/physics?view=solved#question-10');
    expect(url.endsWith('/akueb/X/physics')).toBe(true);
    expect(url).not.toContain('?');
    expect(url).not.toContain('#');
  });

  it('serializeJsonLd escapes script-breaking characters', () => {
    const out = serializeJsonLd({ title: '</script><script>alert("x&y")</script>' });
    expect(out).not.toContain('</script>');
    expect(out).toContain('\\u003c/script\\u003e');
    expect(out).toContain('\\u0026');
  });

  it('isKnownSubjectSlug accepts valid AKU-EB subjects and rejects arbitrary slugs', () => {
    expect(isKnownSubjectSlug('physics')).toBe(true);
    expect(isKnownSubjectSlug('biology')).toBe(true);
    expect(isKnownSubjectSlug('islamiyat')).toBe(true);
    expect(isKnownSubjectSlug('not-a-real-subject-xyz')).toBe(false);
  });
});
