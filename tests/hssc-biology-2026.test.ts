import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { biology2026Tabs, biologyAnnualOriginal, biologyAnnualResources } from '@/lib/hsscBiologyAnnualResources';
import { hsscBiology2026Papers } from '@/lib/hsscBiology2026';
import { hsscBiologyChapterMcqs, hsscBiologyChapterTheory } from '@/lib/hsscBiologyChapterQuestions';
import { getAllStandardPapers, getFallbackPaper } from '@/lib/paperDataService';
import { gradablePracticeQuestions } from '@/services/assessment/service';

test('both 2026 Biology classes have two canonical papers and their original marking notes', () => {
  expect(hsscBiology2026Papers.map(paper => paper.questions.length)).toEqual([50, 11, 50, 13]);
  for (const paper of hsscBiology2026Papers) {
    expect(getFallbackPaper(paper.paperCode)?.questions).toHaveLength(paper.questions.length);
    expect(getAllStandardPapers().filter(item => item.paperCode === paper.paperCode)).toHaveLength(1);
    expect(existsSync('public' + paper.fileUrl)).toBe(true);
    expect(paper.questions.every(question => !question.sourceRegion.diagramUrl ||
      existsSync('public' + question.sourceRegion.diagramUrl))).toBe(true);
  }
  for (const grade of [11, 12] as const) {
    const notes = biology2026Tabs(grade)[2];
    const archive = biologyAnnualOriginal(notes.href.split('/').at(-1)!);
    expect(archive?.document).toMatchObject({ grade, year: 2026 });
    expect(existsSync('public' + archive?.document.fileUrl)).toBe(true);
  }
  expect(biologyAnnualResources(12).filter(item => item.year < 2026)).toHaveLength(28);
});

test('2026 Biology questions use one current chapter, preserve written alternatives, and exclude unscored MCQs', () => {
  const banks = [11, 12].map(grade => hsscBiologyChapterMcqs('akueb', grade, 'biology', '/biology')!);
  const theory = [11, 12].flatMap(grade => hsscBiologyChapterTheory('akueb', grade, 'biology')!);
  for (const paper of hsscBiology2026Papers) {
    if (paper.paperCode.endsWith('-P1')) {
      const gradable = gradablePracticeQuestions(paper.paperCode, paper.questions);
      expect(gradable).toHaveLength(paper.academicClass.level === 11 ? 46 : 47);
      for (const question of paper.questions) {
        const matches = banks.flatMap(bank => bank.units.filter(unit =>
          unit.groups.some(group => group.questionIds.includes(question.id))));
        if (question.sourceRegion.single_answer_review_required) {
          expect(matches, question.id).toHaveLength(0);
        } else {
          expect(matches.map(unit => String(unit.unitNumber)), question.id)
            .toEqual([question.topics?.[0]?.topic.topicNumber]);
        }
      }
      continue;
    }
    for (const question of paper.questions) {
      const extended = question.questionType === 'EXTENDED_RESPONSE';
      const matches = theory.flatMap(unit => unit[extended ? 'erqs' : 'crqs'].filter(item => item.id === question.id));
      expect(matches, question.id).toHaveLength(1);
      expect(matches[0].modelAnswer).toBeTruthy();
      if (extended) expect(matches[0].choiceInstruction).toMatch(/Attempt one alternative/);
    }
  }
});
