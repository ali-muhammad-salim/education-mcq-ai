import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { getFallbackPaper } from '@/lib/paperDataService';
import { hasUrduDigitalModel, urduPaperDirectory, urduPaperText, urduQuestions, urduSources } from '@/lib/sscUrdu';

test('Urdu annual and model papers have unique codes and the correct grade and part', () => {
  expect(urduPaperDirectory).toHaveLength(56);
  expect(new Set(urduPaperDirectory.map(paper => paper.paperCode)).size).toBe(56);
  for (const roman of ['IX', 'X'] as const) {
    const sources = urduSources(roman);
    expect(new Set(sources.map(source => source.id)).size).toBe(sources.length);
    expect(sources.filter(source => !source.model && source.kind === 'paper-1')).toHaveLength(13);
    expect(sources.filter(source => !source.model && source.kind === 'paper-2')).toHaveLength(13);
    expect(sources.find(source => source.id === '2014-paper-1')?.url).toMatch(/_P2_14\.pdf$/);
    expect(sources.find(source => source.id === '2014-paper-2')?.url).toMatch(/_P1_14\.pdf$/);
    expect(getFallbackPaper(`URD-${roman}-2026-P1`)?.academicClass.level).toBe(roman === 'IX' ? 9 : 10);
  }
  expect(urduSources('IX').some(source => source.id === '2012-reference-key')).toBe(false);
});

test('recent papers retain different syllabus and question layouts across grades', () => {
  const ix = urduSources('IX');
  const x = urduSources('X');
  const ix2026 = urduQuestions('IX', ix.find(source => source.id === '2026-paper-1')!).mcqs;
  const x2026 = urduQuestions('X', x.find(source => source.id === '2026-paper-1')!).mcqs;
  expect(ix2026.filter(item => item.skill === 'grammar').map(item => item.number)).toEqual([27, 28, 29, 30]);
  expect(x2026.filter(item => item.skill === 'grammar')).toHaveLength(0);
  expect(ix2026.every(item => item.acceptedChoices.length === 0)).toBe(true);
  expect(urduQuestions('IX', ix.find(source => source.id === '2025-paper-1')!).mcqs[27].acceptedChoices).toEqual(['D']);
  expect(urduQuestions('X', x.find(source => source.id === '2023-paper-1')!).mcqs[0].acceptedChoices).toEqual(['D']);
  expect(urduQuestions('X', x.find(source => source.id === '2026-paper-2')!).written.map(item => item.page))
    .toEqual([2, 2, 3, 4, 4, 5, 6, 8, 11]);
});

test('the Class IX model paper offers the printed objective questions by skill', () => {
  const sources = urduSources('IX');
  const paper = sources.find(source => source.id === 'model-2026-paper-1')!;
  const { mcqs } = urduQuestions('IX', paper);
  expect(mcqs).toHaveLength(30);
  expect(mcqs.filter(item => item.skill === 'listening').map(item => item.number))
    .toEqual(Array.from({ length: 14 }, (_, index) => index + 1));
  expect(mcqs.filter(item => item.skill === 'reading')).toHaveLength(12);
  expect(mcqs.filter(item => item.skill === 'grammar')).toHaveLength(4);
  expect(mcqs.every(item => item.stem && item.options?.length === 4 && !item.acceptedChoices.length)).toBe(true);
  expect(mcqs[3].options).toEqual(['۱۶۳۳ء', '۱۶۳۷ء', '۱۶۹۶ء', '۱۶۹۹ء']);
  expect(sources.find(source => source.id === 'model-2026-transcript')?.url).toContain('Model-Listening-Passages');
});

test('both 2026 digital papers preserve prompts, four options, and written marks', () => {
  for (const roman of ['IX', 'X'] as const) {
    const sources = urduSources(roman);
    const { mcqs } = urduQuestions(roman, sources.find(source => source.id === '2026-paper-1')!);
    expect(mcqs).toHaveLength(30);
    for (const question of mcqs) {
      expect(question.stem).toMatch(/\p{Script=Arabic}/u);
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options).size).toBe(4);
      expect(question.acceptedChoices).toEqual([]);
    }
    const { written } = urduQuestions(roman, sources.find(source => source.id === '2026-paper-2')!);
    expect(written).toHaveLength(roman === 'IX' ? 10 : 9);
    expect(written.every(item => Boolean(item.prompt))).toBe(true);
    expect(written.reduce((total, item) => total + (item.marks ?? 0), 0)).toBe(45);
    const figure = written.find(item => item.number === '4')?.figure;
    expect(figure).toBeDefined();
    expect(existsSync(`public${figure!.src}`)).toBe(true);
  }
});

test('both model paper pairs have selectable Urdu questions and source references', () => {
  for (const roman of ['IX', 'X'] as const) {
    const papers = urduSources(roman).filter(source => source.model && source.kind.startsWith('paper-'));
    expect(papers).toHaveLength(2);
    expect(papers.every(paper => hasUrduDigitalModel(roman, paper))).toBe(true);
    const objective = papers.find(paper => paper.kind === 'paper-1')!;
    const { mcqs } = urduQuestions(roman, objective);
    expect(mcqs.map(item => item.number)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(mcqs.every(item => item.stem && item.options?.length === 4 && item.acceptedChoices.length === 0)).toBe(true);
    if (roman === 'X') {
      expect(mcqs.filter(item => item.skill === 'listening')).toHaveLength(16);
      expect(mcqs.filter(item => item.skill === 'reading').map(item => item.passagePage))
        .toEqual([...Array(7).fill(6), ...Array(7).fill(9)]);
    }
    const writtenPaper = papers.find(paper => paper.kind === 'paper-2')!;
    const { written } = urduQuestions(roman, writtenPaper);
    expect(written.filter(item => item.type === 'crqs')).toHaveLength(7);
    expect(written.filter(item => item.type === 'erqs')).toHaveLength(3);
    expect(written.every(item => /\p{Script=Arabic}/u.test(item.prompt ?? ''))).toBe(true);
    expect(written.reduce((marks, item) => marks + (item.marks ?? 0), 0)).toBe(45);
    const figure = written.find(item => item.number === '4')?.figure;
    expect(figure && existsSync(`public${figure.src}`)).toBe(true);
  }
});

test('all 52 annual Urdu papers have selectable questions and traceable source pages', () => {
  for (const roman of ['IX', 'X'] as const) {
    const papers = urduSources(roman).filter(source => !source.model && /^paper-/.test(source.kind));
    expect(papers).toHaveLength(26);
    for (const paper of papers) {
      const { mcqs, written } = urduQuestions(roman, paper);
      if (paper.kind === 'paper-1') {
        expect(mcqs.map(item => item.number)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
        for (const item of mcqs) {
          expect(item.stem, paper.id).toMatch(/\p{Script=Arabic}/u);
          expect(item.options, paper.id).toHaveLength(4);
          expect(new Set(item.options).size, paper.id).toBe(4);
          expect(item.options?.every(option => option.length && !option.includes('�')), paper.id).toBe(true);
          expect(item.page, paper.id).toBeGreaterThanOrEqual(2);
        }
      } else {
        expect(written.reduce((marks, item) => marks + (item.marks ?? 0), 0), paper.id).toBe(45);
        expect(written.every(item => /\p{Script=Arabic}/u.test(item.prompt ?? '')), paper.id).toBe(true);
        const figure = written.find(item => item.number === '4')?.figure;
        expect(figure && existsSync(`public${figure.src}`), paper.id).toBe(true);
      }
    }
  }
});

test('every Urdu objective paper has inline text for both reading passages', () => {
  for (const roman of ['IX', 'X'] as const) {
    const sources = urduSources(roman);
    for (const paper of sources.filter(item => item.kind === 'paper-1')) {
      const text = urduPaperText(roman, paper);
      const reading = urduQuestions(roman, paper).mcqs.filter(item => item.skill === 'reading');
      const pages = [...new Set(reading.map(item => String(item.passagePage)))];
      expect(Object.keys(text.reading ?? {}), paper.id).toEqual(pages);
      for (const page of pages) {
        expect(text.reading?.[page].join(' ').match(/\p{Script=Arabic}/gu)?.length, paper.id)
          .toBeGreaterThan(300);
      }
      const hasScript = sources.some(item => item.kind === 'transcript' && item.year === paper.year && item.model === paper.model);
      expect(Object.keys(text.listening ?? {}), paper.id).toEqual(hasScript ? ['1', '2'] : []);
    }
    for (const paper of sources.filter(item => item.kind === 'paper-2' && (item.model || item.year === 2026))) {
      const text = urduPaperText(roman, paper);
      const questions = urduQuestions(roman, paper).written;
      for (const question of questions.filter(item => item.passagePage && item.number !== '2a(ii)')) {
        expect(text.written?.[question.number].join(' '), paper.id).toMatch(/\p{Script=Arabic}/u);
      }
    }
  }
});
