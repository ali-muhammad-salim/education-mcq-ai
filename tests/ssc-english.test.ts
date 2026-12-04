import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { englishAnswerKey, englishPaperDirectory, englishQuizPaper, englishSources, sscEnglishRoman } from '@/lib/sscEnglish';
import { englishAnnualPaper } from '@/lib/sscEnglishAnnual';
import { englishWritten } from '@/lib/sscEnglishPractice';
import { getAllStandardPapers } from '@/lib/paperDataService';
import { sourcePracticeQuestion } from '@/services/assessment/service';

test('both SSC grades expose separate English sources without duplicate paper codes', () => {
  expect(sscEnglishRoman('akueb', 9, 'english-compulsory')).toBe('IX');
  expect(sscEnglishRoman('akueb', 10, 'english-compulsory')).toBe('X');
  expect(sscEnglishRoman('akueb', 11, 'english-compulsory')).toBeNull();
  expect(new Set(englishPaperDirectory.map(paper => paper.paperCode)).size).toBe(englishPaperDirectory.length);
  for (const roman of ['IX', 'X'] as const) {
    const sources = englishSources(roman);
    expect(new Set(sources.map(source => source.id)).size).toBe(sources.length);
    expect(sources.some(source => source.year === 2026 && source.kind === 'audio')).toBe(true);
    expect(sources.some(source => source.model && source.kind === 'transcript')).toBe(true);
    expect(englishWritten[roman].crqs).toHaveLength(3);
    expect(englishWritten[roman].erqs).toHaveLength(2);
  }
  expect(getAllStandardPapers().some(paper => paper.paperCode === 'ENG-X-2026-P1')).toBe(true);
});

test('digital keys preserve alternate answers and universal credit from the source', () => {
  expect(englishAnswerKey('IX', 2023)?.[6]).toBe('C, A');
  expect(englishAnswerKey('IX', 2022)?.[14]).toBe('All options accepted');
  expect(englishAnswerKey('X', 2024)?.[19]).toBe('Board symbol •');
  expect(englishAnswerKey('X', 2026)).toBeUndefined();
  expect(englishAnnualPaper('IX', 2023).mcqs[6].acceptedChoices).toEqual(['C', 'A']);
  expect(englishAnnualPaper('IX', 2022).mcqs[14].acceptedChoices).toEqual(['A', 'B', 'C', 'D']);
  expect(englishAnnualPaper('X', 2024).mcqs[19].acceptedChoices).toEqual([]);
});

test('every archived annual English paper has questions indexed by printed page and skill', () => {
  const years = [2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2022, 2023, 2024, 2025, 2026];
  for (const roman of ['IX', 'X'] as const) {
    const annualSources = englishSources(roman).filter(source => !source.model);
    for (const kind of ['paper-1', 'paper-2']) {
      expect(annualSources.filter(source => source.kind === kind).map(source => source.year).sort()).toEqual(years);
    }
    for (const year of years) {
      const { mcqs, written } = englishAnnualPaper(roman, year);
      expect(mcqs.length).toBeGreaterThanOrEqual(25);
      expect(mcqs.map(item => item.number)).toEqual(Array.from({ length: mcqs.length }, (_, index) => index + 1));
      expect(mcqs.every(item => item.page >= item.passagePage)).toBe(true);
      const key = englishAnswerKey(roman, year);
      if (key) expect(key).toHaveLength(mcqs.length);
      expect(new Set(written.map(item => item.number)).size).toBe(written.length);
      expect(written.some(item => item.type === 'crqs')).toBe(true);
      expect(written.some(item => item.type === 'erqs')).toBe(true);
    }
  }
  expect(englishSources('IX').find(source => source.id === '2014-paper-1')?.url).toMatch(/IX_PQP_ENG_P2_14\.pdf$/);
  expect(englishAnnualPaper('IX', 2012).mcqs.some(item => item.skill === 'grammar')).toBe(false);
  expect(englishAnnualPaper('IX', 2026).mcqs.find(item => item.skill === 'grammar')?.number).toBe(25);
  expect(englishAnnualPaper('X', 2026).mcqs.find(item => item.skill === 'grammar')?.number).toBe(27);
});

test('all six English practice quizzes have unique items, one correct choice and four explanations', () => {
  const ids = new Set<string>();
  for (const roman of ['IX', 'X']) {
    const audio = `public/materials/ssc/english/listening-practice-${roman.toLowerCase()}.wav`;
    expect(existsSync(audio)).toBe(true);
    expect(readFileSync(audio).subarray(8, 12).toString()).toBe('WAVE');
    for (const skill of ['LISTENING', 'READING', 'GRAMMAR']) {
      const paper = englishQuizPaper(`ENG-${roman}-SKILL-${skill}`)!;
      expect(paper.questions).toHaveLength(6);
      for (const question of paper.questions) {
        expect(ids.has(question.id)).toBe(false);
        ids.add(question.id);
        const content = sourcePracticeQuestion(question);
        expect(content.options.filter(option => option.isCorrect)).toHaveLength(1);
        expect(content.options.map(option => option.feedback)).toEqual(Array(4).fill(expect.stringMatching(/\S/)));
        expect(question.sourceRegion.current_slo).toMatch(roman === 'IX' ? /^[123]\./ : /^[456]\./);
      }
    }
  }
  expect(englishQuizPaper('ENG-XI-SKILL-READING')).toBeUndefined();
});
