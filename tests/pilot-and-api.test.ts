import { describe, expect, it } from 'vitest';
import { getFallbackPaper } from '@/lib/paperDataService';
import { officialPaperDurationMin } from '@/services/assessment/service';
import { GET as getModelPapers } from '@/app/api/model-papers/route';

describe('Phase 2A.3: Official paper timing alignment', () => {
  it('resolves official 70-minute duration for PHY-IX-2025-P1 from metadata/bundle', () => {
    const paper = getFallbackPaper('PHY-IX-2025-P1');
    expect(paper).not.toBeNull();
    expect(paper?.durationMinutes).toBe(70);
    expect(officialPaperDurationMin('PHY-IX-2025-P1', paper, paper!.questions.length)).toBe(70);
  });

  it('resolves official durations from paper_source_metadata.json even when paper omits durationMinutes', () => {
    expect(officialPaperDurationMin('PHY-IX-2025-P1', {}, 40)).toBe(70);
    expect(officialPaperDurationMin('PHY-IX-2024-P1', {}, 40)).toBe(70);
    expect(officialPaperDurationMin('PHY-X-2025-P1', {}, 40)).toBe(70);
    expect(officialPaperDurationMin('MTH-IX-2025-P1', {}, 45)).toBe(80);
  });

  it('uses subset practice timing (20 or 55 min) when isSubset is true', () => {
    const paper = getFallbackPaper('PHY-IX-2025-P1');
    expect(officialPaperDurationMin('PHY-IX-2025-P1', paper, 10, { isSubset: true })).toBe(20);
    expect(officialPaperDurationMin('PHY-IX-2025-P1', paper, 25, { isSubset: true })).toBe(55);
  });
});

describe('Phase 2A.3: Bounded /api/model-papers API', () => {
  it('returns a paginated, lightweight JSON list well under 1 MB with public Cache-Control', async () => {
    const res = await getModelPapers(new Request('http://localhost:3000/api/model-papers'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('public');
    expect(res.headers.get('cache-control')).toContain('max-age=300');

    const rawText = await res.text();
    expect(Buffer.byteLength(rawText, 'utf8')).toBeLessThan(1024 * 1024);

    const payload = JSON.parse(rawText);
    expect(payload.success).toBe(true);
    expect(payload.page).toBe(1);
    expect(payload.limit).toBe(20);
    expect(typeof payload.totalPapers).toBe('number');
    expect(Array.isArray(payload.papers)).toBe(true);
    expect(payload.papers.length).toBeGreaterThan(0);
    expect(payload.papers.length).toBeLessThanOrEqual(20);

    // Lightweight summaries strip heavyweight question bodies by default
    const first = payload.papers[0];
    expect(first.questions).toBeUndefined();
    expect(typeof first.questionCount).toBe('number');
  });

  it('clamps excessive limit parameters to 50 and supports single-paper question lookup', async () => {
    const listRes = await getModelPapers(new Request('http://localhost:3000/api/model-papers?page=1&limit=999'));
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.limit).toBe(50);
    expect(listJson.papers.length).toBeLessThanOrEqual(50);

    const singleRes = await getModelPapers(new Request('http://localhost:3000/api/model-papers?paperCode=PHY-IX-2025-P1'));
    expect(singleRes.status).toBe(200);
    const singleJson = await singleRes.json();
    expect(singleJson.success).toBe(true);
    expect(singleJson.papers.length).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(singleJson.papers[0].questions)).toBe(true);
    expect(singleJson.papers[0].questions.length).toBe(40);
  });
});
