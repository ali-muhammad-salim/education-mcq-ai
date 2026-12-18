import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import {
  answerFlushDebounceMs,
  calibrateDeadlineMonoMs,
  remainingSecondsFromMono,
} from '@/lib/use-secure-exam';
import {
  cacheSingleDiagramOffline,
  getCachedDiagramSrc,
  revokeDiagramBlobUrls,
} from '@/lib/exam-cache';

describe('Monotonic exam timer & expiry flush helpers', () => {
  it('calibrates remaining time from serverNow and ignores client wall-clock skew', () => {
    const serverNow = Date.parse('2026-12-13T10:00:00.000Z');
    const deadlineIso = '2026-12-13T10:30:00.000Z'; // 1800s from serverNow
    const skewedWallNow = serverNow + 5 * 60 * 1000; // client clock 5 minutes fast
    const monoStart = 10_000;

    const deadlineMono = calibrateDeadlineMonoMs(deadlineIso, serverNow, monoStart, skewedWallNow);
    expect(remainingSecondsFromMono(deadlineMono, monoStart)).toBe(1800);
    // Advance monotonic clock by 125 seconds (simulating background tab resume without drift)
    expect(remainingSecondsFromMono(deadlineMono, monoStart + 125_000)).toBe(1675);
    // Clamps cleanly at 0 once past deadline
    expect(remainingSecondsFromMono(deadlineMono, monoStart + 1_900_000)).toBe(0);
  });

  it('falls back to wall clock when serverNow is absent (guest exams)', () => {
    const wallNow = Date.parse('2026-12-13T10:00:00.000Z');
    const deadlineIso = '2026-12-13T10:15:00.000Z';
    const deadlineMono = calibrateDeadlineMonoMs(deadlineIso, undefined, 5_000, wallNow);
    expect(remainingSecondsFromMono(deadlineMono, 5_000)).toBe(900);
  });

  it('uses 0ms flush debounce in the final 10 seconds and 1200ms otherwise', () => {
    expect(answerFlushDebounceMs(60)).toBe(1200);
    expect(answerFlushDebounceMs(11)).toBe(1200);
    expect(answerFlushDebounceMs(10)).toBe(0);
    expect(answerFlushDebounceMs(1)).toBe(0);
    expect(answerFlushDebounceMs(0)).toBe(0);
  });
});

describe('Diagram blob URL revocation', () => {
  it('revokes cached blob URLs and clears memoryDiagramBlobUrls map', async () => {
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-diagram-1');
    const fakeCache = {
      match: vi.fn().mockResolvedValue(new Response(new Blob(['img']), { status: 200 })),
      put: vi.fn().mockResolvedValue(undefined),
    };
    const globalObj = globalThis as unknown as { window?: unknown };
    const origWindow = globalObj.window;
    globalObj.window = {
      caches: { open: vi.fn().mockResolvedValue(fakeCache) },
    };

    try {
      const url = '/paper-crops/PHY-IX-2025-P1/q1.png';
      const cached = await cacheSingleDiagramOffline(url, 'high');
      expect(cached).toBe('blob:mock-diagram-1');
      expect(getCachedDiagramSrc(url)).toBe('blob:mock-diagram-1');

      revokeDiagramBlobUrls();
      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-diagram-1');
      expect(getCachedDiagramSrc(url)).toBe(url);
    } finally {
      globalObj.window = origWindow;
      revokeSpy.mockRestore();
      createSpy.mockRestore();
    }
  });
});
