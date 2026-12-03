import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hsscMathematicsAnnualPapers, hsscMathematicsChapterMcqs, hsscMathematicsChapterTheory } from '@/lib/hsscMathematicsAnnual';
import { paperChoices, paperScoringAnswers } from '@/lib/paperPresentation';
import { groupDuplicateQuestions } from '@/lib/uniqueQuestions';

const paper = (code: string) => hsscMathematicsAnnualPapers.find(entry => entry.paperCode === code)!;
const answers = (question: ReturnType<typeof paper>['questions'][number]) =>
  paperScoringAnswers(question.sourceRegion, paperChoices(question.sourceRegion.choices));

describe('HSSC Mathematics annual archive', () => {
  it('scores independently reviewed choices while leaving invalid printed questions for review', () => {
    const xi = paper('MTH-XI-2026-P1').questions;
    const xii = paper('MTH-XII-2026-P1').questions;
    expect(answers(xi[2])).toEqual(['A', 'B']);
    expect(xi[2].sourceRegion.official_answer).toBeUndefined();
    expect(xi.filter(question => !answers(question).length).map(question => question.questionNumber)).toEqual(['45']);
    expect(xii.filter(question => !answers(question).length).map(question => question.questionNumber)).toEqual(['6', '34', '44']);
    expect(answers(paper('MTH-XI-2024-P1').questions[6])).toEqual(['B', 'C']);
  });

  it('keeps archive numbering, files, and chapter memberships consistent', () => {
    expect(paper('MTH-XI-2021-P1').questions).toHaveLength(65);
    expect(paper('MTH-XI-2022-P1')).toBeUndefined();
    expect(paper('MTH-XII-2022-P1').questions).toHaveLength(65);
    for (const entry of hsscMathematicsAnnualPapers) {
      expect(existsSync('public' + entry.fileUrl)).toBe(true);
      expect(new Set(entry.questions.map(question => question.questionNumber)).size).toBe(entry.questions.length);
      for (const question of entry.questions) expect(existsSync('public' + question.sourceRegion.diagramUrl)).toBe(true);
    }
    const groups = hsscMathematicsChapterMcqs('akueb', 11, 'mathematics', '/akueb/XI/mathematics')!;
    expect(groups.units.find(unit => unit.unitNumber === 11)?.groups.flatMap(group => group.questionIds))
      .toContain('MTH-XII-2026-P1-q50');
    const repeated = groupDuplicateQuestions(groups.papers.flatMap(entry => entry.questions), question => question)
      .find(group => group.some(question => question.id === 'MTH-XI-2017-P1-q2'));
    expect(repeated?.map(question => question.id)).toEqual([
      'MTH-XI-2025-P1-q2', 'MTH-XI-2018-P1-q1', 'MTH-XI-2017-P1-q2',
    ]);
  });

  it('lists repeated written questions once and keeps links to the other papers', () => {
    const theory = hsscMathematicsChapterTheory('akueb', 11, 'mathematics')!;
    const chapter = theory.find(unit => unit.unitNumber === 3)!;
    expect(chapter.crqs.find(question => question.id === 'MTH-XI-2026-P2-q3c')?.additionalSources?.[0]?.href)
      .toContain('MTH-XI-2023-P2');
    expect(chapter.crqs.some(question => question.id === 'MTH-XI-2023-P2-q3i')).toBe(false);
    expect(chapter.crqs.find(question => question.id === 'MTH-XI-2026-P2-q3b')?.sourceNote)
      .toContain('positive root');
  });

  it('accounts for each printed 2017–2019 written question and the board’s selectable marks', () => {
    const older = hsscMathematicsAnnualPapers.filter(entry => entry.examYear <= 2019 && entry.paperCode.endsWith('-P2'));
    expect(older).toHaveLength(6);
    expect(older.reduce((sum, entry) => sum + entry.questions.length, 0)).toBe(118);
    for (const entry of older) {
      const groups = new Map<number, typeof entry.questions>();
      for (const question of entry.questions) {
        const number = parseInt(question.questionNumber, 10);
        groups.set(number, [...(groups.get(number) ?? []), question]);
        expect(question.sourceRegion.pageNumber).toBeGreaterThan(1);
        expect(question.sourceRegion.official_marking_notes).toContain('#page=');
      }
      const printedQuestionCount = entry.academicClass.level === 11 && entry.examYear < 2019 ? 10 : 8;
      expect([...groups.keys()]).toEqual(Array.from({ length: printedQuestionCount }, (_, index) => index + 1));
      expect(entry.questionCount).toBe(printedQuestionCount);
      const marks = [...groups.values()].reduce((total, group) => {
        const instructions = group[0].sourceRegion.choice_instruction;
        if (!instructions) return total + group.reduce((sum, question) => sum + question.marks, 0);
        const alternatives = new Map<string, number>();
        for (const question of group) {
          const alternative = question.questionNumber.replace(/^\d+/, '')[0];
          alternatives.set(alternative, (alternatives.get(alternative) ?? 0) + question.marks);
        }
        expect(new Set(alternatives.values()).size).toBe(1);
        return total + [...alternatives.values()][0] * (instructions.startsWith('Choose two') ? 2 : 1);
      }, 0);
      expect(marks).toBe(entry.totalMarks);
    }
  });
});
