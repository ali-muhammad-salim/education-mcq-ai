import { expect, test } from 'vitest';
import biology from '@/data/hsscBIOReviewedSlos.json';
import chemistry from '@/data/hsscCHMReviewedSlos.json';
import maths from '@/data/hsscMTHReviewedSlos.json';
import { getFallbackPaper } from '@/lib/paperDataService';

test('reviewed outcomes resolve to the intended paper, question and chapter', () => {
  for (const [code, entries] of Object.entries({ ...biology, ...chemistry, ...maths })) {
    const paper = getFallbackPaper(code);
    expect(paper?.paperCode).toBe(code);
    const questions = new Map(paper?.questions.map(q => [String(q.questionNumber), q]));
    for (const [number, slo] of Object.entries(entries)) {
      const q = questions.get(number);
      expect(q?.sourceRegion.current_mapping?.[0]?.code, code + " Q" + number).toBe(slo);
      expect(q?.sourceRegion.current_slo, code + ' Q' + number).toBe(slo);
      expect(String(q?.topics?.[0]?.topic?.topicNumber), code + ' Q' + number).toBe(slo.split('.')[0]);
    }
  }
});

test('retains the independent events question only in the original Maths paper', () => {
  const q = getFallbackPaper('MTH-XI-2017-P1')?.questions.find(row => String(row.questionNumber) === '16');
  expect(q?.sourceRegion.out_of_syllabus).toBe(true);
  expect(q?.sourceRegion.current_slo).toBeUndefined();
  expect(q?.topics).toEqual([]);
});
