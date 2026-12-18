import reviewedData from '../data/hsscMTHReviewedSlos.json';
import type { PaperData, QuestionData } from '@/lib/paperDataService';
import type { HsscMcqsData } from '@/lib/hsscMcqsData';
import type { ChapterUnitData } from '@/components/ChapterTheoryPracticeClient';
import { hsscMathematicsSyllabus } from '@/lib/hsscMathematicsSyllabus';
import models from '@/data/mathematics/hssc_model_papers.json';
import annual from '@/data/mathematics/hssc_annual_papers.json';
import mathematicsXi2026Review from '@/data/mathematics/hssc_xi_2026_answer_review.json';
import mathematicsXii2026Review from '@/data/mathematics/hssc_xii_2026_answer_review.json';

const reviewedSlos: Record<string, Record<string, string>> = reviewedData;

type SourceQuestion = {
  number: string;
  unit: number;
  outOfSyllabus?: boolean;
  prompt?: string;
  page: number;
  originalPage?: number;
  image: string;
  marks?: number;
  slo?: string | null;
  answer?: string;
  accepted?: string[];
  answerReview?: string;
  numerical?: boolean;
  level?: string;
  choice?: string | null;
};

const chapters = new Map([11, 12].flatMap(grade =>
  hsscMathematicsSyllabus('akueb', grade, 'mathematics')!.units.map(unit => [unit.unitNumber, { ...unit, grade }] as const),
));

const numericalQuestions: Record<string, readonly string[]> = {
  'MTH-XI-2025-P2': ['1', '2', '3i', '3ii', '4i', '7b', '8'],
  'MTH-XI-2026-P2': ['1', '2b', '2c', '3a', '3b', '3c', '4', '6a', '7a', '9'],
  'MTH-XII-2025-P2': ['1', '2c', '3a', '3b', '3c', '4', '6', '7a', '7b', '7c', '9a', '9b'],
  'MTH-XI-2023-P2': ['1', '2i', '3i', '3ii', '3iii', '4i', '4ii', '5ii', '6bi'],
  'MTH-XI-2024-P2': ['1', '2', '3i', '3ii', '7b'],
  'MTH-XII-2023-P2': ['1', '2ai', '2aii', '2bi', '2bii', '2ci', '2cii', '3ai', '3aii', '3b', '3ci', '3cii', '4', '6', '7a', '7b', '7c', '9a', '9b'],
  'MTH-XII-2024-P2': ['1i', '1ii', '2a', '2b', '2c', '3a', '3b', '3c', '4i', '4ii', '6', '7a', '7b', '7c', '9a', '9b'],
  'MTH-XII-2026-P2': ['2b', '2c', '3a', '3b', '3c', '4', '6', '7a', '7b', '7c', '9a', '9b'],
};
const workedAnswers: Record<string, Map<string, { answer: string | null; explanation: string; accepted?: string[] }>> = {
  'MTH-XI-2026-P1': new Map(mathematicsXi2026Review.map(item => [item.number, item])),
  'MTH-XII-2026-P1': new Map(mathematicsXii2026Review.map(item => [item.number, item])),
};
const repeatedWrittenQuestions: Record<string, string> = {
  'MTH-XI-2023-P2-q3i': 'MTH-XI-2026-P2-q3c',
  'MTH-XI-2024-P2-q3ii': 'MTH-XI-2026-P2-q3b',
  'MTH-XII-2018-P2-q7a': 'MTH-XII-2025-P2-q7c',
};
const harmonicMeanQuestions = new Set(['MTH-XI-2024-P2-q3ii', 'MTH-XI-2026-P2-q3b']);
const repeatedMcqGroups = [
  ['MTH-XI-2017-P1-q2', 'MTH-XI-2018-P1-q1', 'MTH-XI-2025-P1-q2'],
  ['MTH-XI-2017-P1-q28', 'MTH-XI-2018-P1-q29', 'MTH-XI-2025-P1-q42'],
  ['MTH-XII-2017-P1-q26', 'MTH-XII-2026-P1-q35'],
  ['MTH-XII-2017-P1-q13', 'MTH-XII-2019-P1-q12'],
  ['MTH-XII-2018-P1-q7', 'MTH-XII-2026-P1-q8'],
];
const repeatedMcqs = new Map(repeatedMcqGroups.flatMap(group => group.map(id => [id, group[0]] as const)));

type MathematicsSource = {
  code: string;
  grade: number;
  year: number;
  part: number;
  model?: boolean;
  pdf: string;
  marking?: string | null;
  key?: string | null;
  totalMarks?: number;
  duration?: number;
  questions: SourceQuestion[];
};

const sources: MathematicsSource[] = [...annual, ...models];

export const hsscMathematicsPapers: PaperData[] = sources.map(source => {
  const first = source.part === 1;
  const roman = source.grade === 11 ? 'XI' : 'XII';
  const questions: QuestionData[] = source.questions.map(question => {
    const id = source.code + '-q' + question.number;
    const review = workedAnswers[source.code]?.get(question.number);
    const chapter = question.outOfSyllabus ? undefined : chapters.get(source.code === 'MTH-XI-2026-P1' && question.number === '41' ? 9 : question.unit);
    const currentCode = reviewedSlos[source.code]?.[question.number]
      ?? (source.grade === 11 && source.year === 2026 ? question.slo : undefined);
    const slo = chapter?.subtopics.flatMap(subtopic => subtopic.slos).find(outcome => outcome.code === currentCode);
    const answer = question.answer ?? review?.answer;
    const accepted = question.accepted ?? review?.accepted;
    const noteHref = source.marking ? source.marking + '#page=' + question.page : undefined;
    return {
      id,
      questionNumber: question.number,
      questionText: question.prompt ?? (first ? 'Choose the correct option from the printed question.' : 'Solve the printed question below.'),
      questionType: first ? 'MULTIPLE_CHOICE' : 'CONSTRUCTED_RESPONSE',
      marks: question.marks ?? 1,
      difficulty: question.level === 'K' ? 'R' : question.level,
      diagramBased: true,
      topics: chapter ? [{ topic: { name: chapter.name, topicNumber: chapter.unitNumber } }] : [],
      sourceRegion: {
        diagramUrl: question.image,
        current_slo: slo?.code,
        current_mapping: chapter && slo ? [{ code: slo.code, description: slo.description, topic: chapter.name, grade: chapter.grade }] : undefined,
        current_syllabus_reviewed: true,
        reviewed_duplicate_key: repeatedMcqs.get(id),
        ...(chapter ? {
          in_syllabus: true,
          mapping_scope: { board: 'AKU-EB', grade: chapter.grade, subject: 'Mathematics' },
          chapter_mapping_verified: true,
          chapter_name: chapter.name,
          chapter_href: `/akueb/${chapter.grade === 11 ? 'XI' : 'XII'}/mathematics/syllabus#unit-${chapter.unitNumber}`,
        } : { out_of_syllabus: true }),
        ...(question.slo ? { slo: question.slo } : {}),
        cognitive_level: question.level === 'K' ? 'R' : question.level,
        ...(first ? {
          choices: Object.fromEntries(['A', 'B', 'C', 'D'].map(letter => [letter, `Option ${letter} in the printed question`])),
          pageNumber: question.page,
          ...(answer ? {
            correct_answer: answer,
            official_answer: question.answer ? accepted?.join(', ') ?? question.answer : undefined,
            answer_origin: question.answer ? 'OFFICIAL_KEY_VERIFIED' : 'INDEPENDENTLY_WORKED',
            explanation: review?.explanation,
            accepted_options: accepted,
            score_accepted_options: Boolean(accepted?.length),
            original_reference_source: source.key ?? undefined,
            original_reference_verified: Boolean(question.answer),
          } : {
            single_answer_review_required: true,
            answer_review_note: review?.explanation ?? question.answerReview ?? 'A verified answer key is pending for this paper.',
            explanation: review?.explanation ?? question.answerReview,
          }),
        } : {
          choice_instruction: question.choice ?? undefined,
          pageNumber: question.originalPage ?? (source.model ? question.page : undefined),
          is_numerical: question.numerical ?? numericalQuestions[source.code]?.includes(question.number) ?? false,
          official_marking_notes: noteHref,
          emarkingExamples: noteHref ? [{ part: question.number, solution: '', pdf: noteHref }] : undefined,
          ...(harmonicMeanQuestions.has(id) && {
            answer_review_note: 'Since a and b are positive, the geometric mean is the positive root: $2\\sqrt{a+b}$.',
          }),
        }),
      },
    };
  });
  return {
    id: source.code, paperCode: source.code,
    title: `Mathematics Class ${roman} ${source.model ? 'Model' : 'Annual'} ${source.year} · Paper ${first ? 'I' : 'II'}`,
    examYear: source.year, examType: source.model ? 'MODEL_EXAM' : 'ANNUAL', examSession: source.model ? 'Model Examination' : 'Annual Examination',
    totalMarks: source.totalMarks ?? (source.year === 2021 || source.year === 2022 ? 65 : 50),
    durationMinutes: source.duration ?? (source.year === 2021 || source.year === 2022 ? 130 : 90),
    rubricInstruction: source.model && !first ? `Answer all ${source.grade === 11 ? 'eight' : 'nine'} questions. Follow the choices printed within the paper.` : undefined,
    questionCount: first ? questions.length : new Set(questions.map(question => parseInt(question.questionNumber, 10))).size,
    fileUrl: source.pdf, markingGuideUrl: source.marking ?? undefined,
    academicClass: { name: 'Class ' + roman, level: source.grade },
    subject: { id: 'mathematics', name: 'Mathematics', code: 'MTH-' + roman },
    questions,
  };
});

export const hsscMathematicsAnnualPapers = hsscMathematicsPapers.filter(paper => paper.examType === 'ANNUAL');

export function hsscMathematicsAnnualTabs(code: string | undefined) {
  const source = sources.find(paper => paper.code === code);
  if (!source) return undefined;
  const exam = sources.filter(paper => paper.grade === source.grade && paper.year === source.year && Boolean(paper.model) === Boolean(source.model));
  return [
    ...exam.map(paper => ({ label: paper.part === 1 ? 'Paper I' : 'Paper II', href: '/past-papers/' + paper.code })),
    ...exam.flatMap(paper => paper.key ? [{ label: 'Official answer key (PDF)', href: paper.key }] : []),
    ...exam.flatMap(paper => paper.marking ? [{ label: 'E-marking notes (PDF)', href: paper.marking }] : []),
  ];
}

export function hsscMathematicsChapterMcqs(board: string, grade: number, subject: string, base: string): HsscMcqsData | null {
  const syllabus = hsscMathematicsSyllabus(board, grade, subject);
  if (!syllabus) return null;
  const papers = hsscMathematicsPapers.filter(paper =>
    (paper.paperCode.endsWith('-P1') || (paper.examType === 'MODEL_EXAM' && paper.academicClass.level === grade)) && (paper.academicClass.level === grade ||
      paper.questions.some(question => question.sourceRegion.mapping_scope?.grade === grade)),
  ).sort((left, right) => right.examYear - left.examYear).map(paper => ({
    code: paper.paperCode, title: paper.title, session: paper.examType === 'MODEL_EXAM' ? `${paper.examYear} Model` : String(paper.examYear), year: paper.examType === 'MODEL_EXAM' ? null : paper.examYear,
    paper: paper.paperCode.endsWith('-P1') ? 'I' as const : 'II' as const, href: '/past-papers/' + paper.paperCode, chapterOnly: paper.academicClass.level !== grade,
    questions: paper.questions.filter(question => question.questionType === 'MULTIPLE_CHOICE' && (paper.academicClass.level === grade ||
      question.sourceRegion.mapping_scope?.grade === grade)).map(question => ({
        ...question,
        topics: question.topics?.map(({ topic }) => ({ topic: { ...topic, topicNumber: String(topic.topicNumber) } })),
      })),
  }));
  return {
    papers,
    totalQuestions: papers.filter(paper => !paper.chapterOnly).reduce((sum, paper) => sum + paper.questions.length, 0),
    units: syllabus.units.map(unit => ({
      unitNumber: unit.unitNumber, name: unit.name, topics: unit.subtopics.map(topic => topic.name),
      href: `${base}/mcqs/chapter-wise/${unit.unitNumber}`,
      groups: papers.map(paper => ({
        paperCode: paper.code,
        questionIds: paper.questions.filter(question => question.topics?.some(
          entry => Number(entry.topic.topicNumber) === unit.unitNumber,
        )).map(question => question.id),
      })),
    })),
  };
}

export function hsscMathematicsChapterTheory(board: string, grade: number, subject: string): ChapterUnitData[] | null {
  const syllabus = hsscMathematicsSyllabus(board, grade, subject);
  if (!syllabus) return null;
  return syllabus.units.map(unit => {
    const entries = hsscMathematicsPapers.flatMap(paper => paper.questions.filter(question =>
      question.questionType === 'CONSTRUCTED_RESPONSE' && question.topics?.[0]?.topic.topicNumber === unit.unitNumber,
    ).map(question => ({ paper, question })));
    const crqs = entries.map(({ paper, question }) => ({
      id: question.id, questionNumber: question.questionNumber, sourceTitle: paper.title, examYear: paper.examYear,
      sourceHref: `/past-papers/${paper.paperCode}#question-${question.questionNumber}`,
      questionText: question.questionText, marks: question.marks, diagramUrl: question.sourceRegion.diagramUrl,
      originalSlo: question.sourceRegion.slo, currentSlo: question.sourceRegion.current_slo ?? undefined,
      choiceInstruction: question.sourceRegion.choice_instruction,
      modelAnswer: '',
      sourceNote: question.sourceRegion.answer_review_note,
      markingNotesHref: question.sourceRegion.official_marking_notes,
    }));
    const groupedCrqs = crqs.flatMap(item => repeatedWrittenQuestions[item.id] ? [] : [{
      ...item,
      additionalSources: crqs.filter(source => repeatedWrittenQuestions[source.id] === item.id)
        .map(source => ({ title: source.sourceTitle, href: source.sourceHref })),
    }]);
    return {
      unitNumber: unit.unitNumber, name: unit.name, subtopics: unit.subtopics.map(topic => topic.name),
      sloCount: unit.subtopics.reduce((sum, topic) => sum + topic.slos.length, 0),
      definitions: [], erqs: [], crqs: groupedCrqs,
      numericals: groupedCrqs.flatMap(item => entries.find(entry => entry.question.id === item.id)?.question.sourceRegion.is_numerical && (item.markingNotesHref || item.id.includes('-MODEL-')) ? [{
        ...item, problem: item.questionText,
        solution: item.markingNotesHref ? `[Open checking hints and worked examples in AKU-EB’s marking notes](${item.markingNotesHref})` : '',
      }] : []),
    };
  });
}
