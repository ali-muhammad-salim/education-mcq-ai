import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hsscChemistryChapterMcqs, hsscChemistryChapterTheory, hsscChemistryPapers, hsscChemistryTabs } from '@/lib/hsscChemistryPapers';
import { hsscChemistrySyllabus } from '@/lib/hsscChemistrySyllabus';
import { hsscMathematicsAnnualTabs, hsscMathematicsChapterMcqs, hsscMathematicsChapterTheory, hsscMathematicsPapers } from '@/lib/hsscMathematicsAnnual';
import { paperChoices, paperScoringAnswers } from '@/lib/paperPresentation';
import { groupDuplicateQuestions, uniqueQuestions } from '@/lib/uniqueQuestions';

describe('HSSC Mathematics models and Chemistry archive', () => {
  it('keeps model editions separate from annual papers and avoids pairing different editions', () => {
    const models = hsscMathematicsPapers.filter(paper => paper.examType === 'MODEL_EXAM');
    expect(models).toHaveLength(5);
    expect(hsscMathematicsAnnualTabs('MTH-XI-MODEL-2026-P1')?.map(tab => tab.href))
      .toEqual(['/past-papers/MTH-XI-MODEL-2026-P1']);
    const maths = hsscMathematicsChapterMcqs('akueb', 11, 'mathematics', '/akueb/XI/mathematics')!;
    expect(maths.papers.find(paper => paper.code === 'MTH-XI-MODEL-2026-P1')?.year).toBeNull();
    expect(maths.units[0].groups.find(group => group.paperCode === 'MTH-XI-MODEL-2026-P1')?.questionIds).toHaveLength(5);
    expect(hsscMathematicsChapterTheory('akueb', 12, 'mathematics')?.flatMap(unit => unit.numericals)
      .some(question => question.id === 'MTH-XII-MODEL-2023-P2-q4')).toBe(true);
  });

  it('uses verified Chemistry keys for scoring and preserves unscored chapter questions', () => {
    for (const [grade, roman] of [[11, 'XI'], [12, 'XII']] as const) {
      const mcqs = hsscChemistryChapterMcqs('akueb', grade, 'chemistry', `/akueb/${roman}/chemistry`)!;
      expect(mcqs.totalQuestions).toBe(grade === 11 ? 525 : 520);
      expect(new Set(mcqs.units.flatMap(unit => unit.groups.flatMap(group => group.questionIds))).size).toBe(mcqs.totalQuestions);
      const official = hsscChemistryPapers.find(paper => paper.paperCode === `CHM-${roman}-2025-P1`)!;
      const reviewed = hsscChemistryPapers.find(paper => paper.paperCode === `CHM-${roman}-2026-P1`)!;
      const answers = ({ sourceRegion }: typeof official.questions[number]) => paperScoringAnswers(sourceRegion, paperChoices(sourceRegion.choices));
      expect(official.questions.filter(question => answers(question).length)).toHaveLength(grade === 11 ? 50 : 49);
      expect(reviewed.questions.filter(question => answers(question).length)).toHaveLength(grade === 11 ? 49 : 45);
      expect(reviewed.questions[0].sourceRegion.answer_origin).toBe('INDEPENDENTLY_WORKED');
      const modelYear = grade === 11 ? 2026 : 2027;
      expect(hsscChemistryTabs(`CHM-${roman}-MODEL-${modelYear}-P1`)?.map(tab => tab.href))
        .toEqual([1, 2].map(part => `/past-papers/CHM-${roman}-MODEL-${modelYear}-P${part}`));
      const syllabus = hsscChemistrySyllabus('akueb', grade, 'chemistry')!;
      expect(syllabus.units).toHaveLength(grade === 11 ? 10 : 12);
      const theory = hsscChemistryChapterTheory('akueb', grade, 'chemistry')!;
      const written = [...theory.flatMap(unit => unit.crqs), ...theory.flatMap(unit => unit.erqs)];
      expect(written.some(item => item.id.startsWith(`CHM-${roman}-MODEL-${modelYear}-P2`) && item.modelAnswer)).toBe(true);
      expect(written.some(item => item.id.startsWith(`CHM-${roman}-2017-P2`) && item.markingNotesHref)).toBe(true);
      expect(hsscChemistryTabs(`CHM-${roman}-2025-P1`)?.map(tab => tab.label))
        .toEqual(['Paper I', 'Paper II', 'Official answer key (PDF)', 'E-marking notes (PDF)']);
      for (const url of [syllabus.original, syllabus.practical, syllabus.guide, syllabus.pacing])
        expect(existsSync('public' + url)).toBe(true);
    }
  });

  it('ships original papers and readable digital questions with individual figures', () => {
    const models = hsscMathematicsPapers.filter(paper => paper.examType === 'MODEL_EXAM');
    for (const paper of [...models, ...hsscChemistryPapers]) {
      expect(existsSync('public' + paper.fileUrl)).toBe(true);
      const numbers = paper.questions.map(question => question.questionNumber);
      expect(new Set(numbers).size).toBe(numbers.length);
      if (paper.paperCode.endsWith('-P1')) expect(numbers).toEqual(Array.from({ length: paper.totalMarks! }, (_, i) => String(i + 1)));
      for (const question of paper.questions) {
        if (paper.subject.name === 'Mathematics') {
          expect(existsSync('public' + question.sourceRegion.diagramUrl)).toBe(true);
          continue;
        }
        expect(question.questionText.length).toBeGreaterThan(10);
        expect(question.questionText).not.toMatch(/printed question|Open Question \d+ in the original paper/);
        expect(question.sourceRegion.diagramUrl).toBeUndefined();
        const choices = question.sourceRegion.choices ?? {};
        if (question.questionType === 'MULTIPLE_CHOICE') {
          expect(Object.keys(choices).sort()).toEqual(['A', 'B', 'C', 'D']);
          for (const choice of Object.values(choices)) expect(choice).not.toMatch(/^$|in the printed question/);
        }
        for (const text of [question.questionText, ...Object.values(choices)]) {
          for (const [, href] of text.matchAll(/!\[[^\]]*\]\((\/paper-crops\/[^)]+)\)/g)) {
            expect(href).toContain('/figure-q');
            expect(existsSync('public' + href)).toBe(true);
          }
        }
      }
    }
    const example = hsscChemistryPapers.find(paper => paper.paperCode === 'CHM-XI-2025-P1')!.questions[0];
    expect(example.questionText).toContain('How many moles of CO₂ contain 12 g of oxygen?');
    expect(example.sourceRegion.choices).toEqual({ A: '0.272', B: '0.375', C: '2.667', D: '3.667' });
    expect(example.diagramBased).toBe(false);
  });

  it('carries Chemistry tables, complete structure options and reviewed reasons into chapter practice', () => {
    const classXI = hsscChemistryChapterMcqs('akueb', 11, 'chemistry', '/akueb/XI/chemistry')!;
    const paper = classXI.papers.find(item => item.code === 'CHM-XI-2025-P1')!;
    const question = paper.questions.find(item => item.questionNumber === '2')!;
    expect(question.questionText).toContain('| Option | % of Carbon | % of Oxygen | % of Chlorine |');
    expect(question.questionText).toContain('| B | 12.1 | 16.1 | 71.8 |');
    expect(question.sourceRegion.option_feedback).toEqual([
      { key: 'A', reason: expect.stringContaining('12.1%') },
      { key: 'B', reason: expect.stringContaining('71.8%') },
      { key: 'C', reason: expect.stringContaining('16.1%') },
      { key: 'D', reason: expect.stringContaining('17.81 g') },
    ]);
    expect(paper.questions.every(item => Array.isArray(item.sourceRegion.option_feedback) && item.sourceRegion.option_feedback.length === 4)).toBe(true);

    const annual = hsscChemistryPapers.find(item => item.paperCode === 'CHM-XII-2025-P1')!;
    const dichromate = annual.questions.find(item => item.questionNumber === '6')!;
    expect(dichromate.sourceRegion.official_answer).toBe('B');
    expect(paperScoringAnswers(dichromate.sourceRegion, paperChoices(dichromate.sourceRegion.choices))).toEqual([]);
    const hybridisation = annual.questions.find(item => item.questionNumber === '15')!;
    const choices = paperChoices(hybridisation.sourceRegion.choices);
    expect(Object.keys(choices).sort()).toEqual(['A', 'B', 'C', 'D']);
    for (const [key, option] of Object.entries(choices)) {
      expect(option).toContain(`/figure-q15-choice-${key.toLowerCase()}.webp`);
    }
    const written = hsscChemistryPapers.find(item => item.paperCode === 'CHM-XII-2026-P2')!;
    const etherNames = written.questions.find(item => item.questionNumber === '2')!;
    expect(etherNames.questionText).toContain('| Part | Ether | Trivial Name |');
    expect(etherNames.questionText.match(/figure-q2-ether-[a-d]\.webp/g)).toHaveLength(4);
  });

  it('groups Class XI Chemistry repeats while preserving questions with different molecules or conditions', () => {
    const data = hsscChemistryChapterMcqs('akueb', 11, 'chemistry', '/akueb/XI/chemistry')!;
    const byId = new Map(data.papers.flatMap(paper => paper.questions.map(question => [question.id, question] as const)));
    const chapter = (number: number) => data.units.find(unit => unit.unitNumber === number)!.groups
      .flatMap(group => group.questionIds.map(id => byId.get(id)!));

    const dipoleGroups = groupDuplicateQuestions(chapter(3), question => question);
    expect(dipoleGroups.find(group => group.some(question => question.id === 'CHM-XI-2022-P1-q15'))?.map(question => question.id))
      .toEqual(['CHM-XI-2022-P1-q15', 'CHM-XI-2019-P1-q10']);
    expect(dipoleGroups.find(group => group.some(question => question.id === 'CHM-XI-2021-P1-q14'))).toHaveLength(1);
    const acidAndBase = uniqueQuestions(chapter(6)).map(question => question.id);
    expect(acidAndBase).toEqual(expect.arrayContaining(['CHM-XI-2025-P1-q36', 'CHM-XI-2024-P1-q38', 'CHM-XI-2017-P1-q9']));
    expect(acidAndBase).not.toContain('CHM-XI-2022-P1-q36');
    expect(hsscChemistryPapers.find(paper => paper.paperCode === 'CHM-XI-2022-P1')!.questions[35].sourceRegion.correct_answer).toBe('C');
  });
});
