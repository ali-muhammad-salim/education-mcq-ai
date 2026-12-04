import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vitest';
import StructuredContent from '@/components/StructuredContent';
import { getAllStandardPapers, getFallbackPaper } from '@/lib/paperDataService';
import { paperChoices, paperScoringAnswers } from '@/lib/paperPresentation';
import prisma from '@/lib/prisma';
import { bundledSscBiologyChapterPapers, sscBiologyChapterMappings } from '@/lib/sscBiologyChapterPapers';
import { groupDuplicateQuestions } from '@/lib/uniqueQuestions';
import { assertQuizAccess, resolveQuiz, sourcePracticeQuestion, type LoadedQuiz } from '@/services/assessment/service';

const papers = bundledSscBiologyChapterPapers.map(paper => getFallbackPaper(paper.paperCode)!);
const question = (code: string, number: string) => getFallbackPaper(code)!.questions.find(item => item.questionNumber === number)!;

afterEach(() => vi.restoreAllMocks());

test('all bundled SSC Biology papers have a source, current mapping or review note, and usable MCQ feedback', () => {
  const codes = papers.map(paper => paper.paperCode);
  expect(new Set(codes).size).toBe(codes.length);
  expect(codes.sort()).toEqual(getAllStandardPapers().map(paper => paper.paperCode).filter(code => /^BIO-(IX|X)-/.test(code)).sort());
  for (const paper of papers) {
    expect(existsSync('public' + paper.fileUrl), paper.paperCode).toBe(true);
    for (const item of paper.questions) {
      const source = item.sourceRegion;
      if (!source.current_mapping?.length) {
        expect(source.mapping_status, item.id).toBe('NO_DIRECT_OUTCOME');
        expect(source.mapping_reason, item.id).toBeTruthy();
      }
      for (const mapping of source.current_mapping ?? []) {
        const grade = mapping.grade ?? source.mapping_scope!.grade;
        expect(sscBiologyChapterMappings(item, grade, Number(mapping.code.split('.')[0])), item.id).toContainEqual(mapping);
      }
      const images = [source.diagramUrl, source.better_response_image, source.weaker_response_image];
      for (const text of [item.questionText, source.model_answer, ...Object.values(source.choices ?? {})]) {
        for (const match of (text ?? '').matchAll(/!\[[^\]]*\]\((\/[^)]+)\)/g)) images.push(match[1]);
      }
      for (const image of images) if (image) expect(existsSync('public' + image), item.id).toBe(true);
      if (item.questionType !== 'MULTIPLE_CHOICE') continue;

      expect(Object.keys(paperChoices(source.choices)).sort(), item.id).toEqual(['A', 'B', 'C', 'D']);
      expect(source.option_feedback?.map(option => option.reason), item.id).toEqual(
        Array.from({ length: 4 }, () => expect.stringMatching(/\S/)),
      );
      const keys = paperScoringAnswers(source, paperChoices(source.choices));
      if (source.single_answer_review_required) {
        expect(keys, item.id).toHaveLength(0);
      } else {
        const practice = sourcePracticeQuestion(item);
        expect(practice.options.filter(option => option.isCorrect).map(option => option.id).sort(), item.id).toEqual(keys);
      }
    }
  }
});

test('papers and quizzes share the restored tables and cropped option images', () => {
  const table = question('BIO-X-2026-P1', '14');
  const quiz = sourcePracticeQuestion(table);
  expect(quiz.stemText).toBe(table.questionText);
  const html = renderToStaticMarkup(createElement(StructuredContent, { text: quiz.stemText }));
  expect(html).toContain('Question table');
  expect(html).toContain('Sensory neuron');

  const osmosis = question('BIO-IX-2023-P1', '13');
  expect(osmosis.questionText).toContain('q13-key.webp');
  expect(sourcePracticeQuestion(osmosis).options.map(option => option.text)).toEqual(
    ['a', 'b', 'c', 'd'].map(key => expect.stringContaining('q13-' + key + '.webp')),
  );
  expect(question('BIO-IX-2025-P2', '6a').questionType).toBe('EXTENDED_RESPONSE');
  expect(question('BIO-IX-2023-P2', '7b').questionType).toBe('EXTENDED_RESPONSE');
  const amylase = question('BIO-IX-2023-P1', '26');
  expect(sourcePracticeQuestion(amylase).options.filter(option => option.isCorrect).map(option => option.id)).toEqual(['A', 'D']);
  expect(question('BIO-X-2026-P1', '38').sourceRegion.single_answer_review_required).toBe(true);
  expect(sscBiologyChapterMappings(question('BIO-X-2026-P1', '22'), 10, 14)).toHaveLength(0);
  expect(sscBiologyChapterMappings(question('BIO-IX-2017-P2', '3'), 10, 11)).toHaveLength(1);
});

test('a confirmed repeat keeps all paper sources but appears once in chapter practice', () => {
  const duplicates = [
    question('BIO-IX-2018-P1', '24'),
    question('BIO-IX-2025-P1', '36'),
    question('BIO-IX-MODEL-2026-P1', '34'),
  ];
  expect(groupDuplicateQuestions(duplicates, item => item)).toEqual([duplicates]);
});

test('a signed-in chapter quiz accepts bundled Biology items and checks its syllabus is still current', async () => {
  vi.spyOn(prisma.quiz, 'findFirst').mockResolvedValue(null);
  vi.spyOn(prisma.topic, 'findFirst').mockResolvedValue({
    id: 'chapter-9-3', name: 'Biodiversity', topicNumber: 3,
    syllabusVersion: {
      id: 'biology-current', fileUrl: '/materials/ssc/biology/biology-ssc-syllabus-2025.pdf',
      sourceDocumentId: null, subjectId: 'biology', subject: { classId: 'ix', name: 'Biology', academicClass: { level: 9 } },
    },
  } as never);
  const lookup = vi.spyOn(prisma.pastPaperQuestion, 'findMany').mockResolvedValue([]);
  vi.spyOn(prisma.user, 'upsert').mockResolvedValue({ id: 'owner' } as never);
  const upsertQuiz = (async ({ create }: { create: { questions?: { create?: unknown } } }) => ({
    ...create, questions: create.questions?.create,
  }) as unknown as LoadedQuiz) as never;
  vi.spyOn(prisma.quiz, 'upsert').mockImplementation(upsertQuiz);
  const versions = vi.spyOn(prisma.syllabusVersion, 'findMany').mockResolvedValue([{ id: 'biology-current' }] as never);

  const quiz = await resolveQuiz('CURRICULUM:chapter-9-3:ALL');
  expect(quiz.questions.length).toBeGreaterThan(20);
  expect(quiz.questions.every(row => !(row.questionData as { sourceQuestionId?: string }).sourceQuestionId)).toBe(true);
  await expect(assertQuizAccess(quiz, null)).resolves.toBeUndefined();
  expect(lookup).toHaveBeenCalledTimes(1);
  versions.mockResolvedValue([]);
  await expect(assertQuizAccess(quiz, null)).rejects.toThrow('The chapter source or syllabus changed');
});
