import reviewedData from '../data/hsscCHMReviewedSlos.json';
import type { PaperData, QuestionData } from '@/lib/paperDataService';
import type { HsscMcqsData } from '@/lib/hsscMcqsData';
import type { ChapterUnitData } from '@/components/ChapterTheoryPracticeClient';
import { hsscChemistrySyllabus } from '@/lib/hsscChemistrySyllabus';
import bundledPapers from '@/data/chemistry/hssc_exam_papers.json';
import answerReviews from '@/data/chemistry/hssc_answer_review.json';
import writtenSolutions from '@/data/chemistry/hssc_written_solutions.json';
import bundledTranscripts from '@/data/chemistry/hssc_question_transcripts.json';
import bundledOptionReasons from '@/data/chemistry/hssc_mcq_option_feedback.json';
import { hsscOptionFeedback } from '@/lib/hsscOptionFeedback';

const reviewedSlos: Record<string, Record<string, string>> = reviewedData;

const reviewedAnswers: Record<string, Record<string, { answer: string | null; explanation: string }>> = answerReviews;
const workedSolutions: Record<string, Record<string, string>> = writtenSolutions;
const transcripts: Record<string, Record<string, { stem: string; choices?: Record<string, string>; needsReview?: boolean }>> = bundledTranscripts;
const optionReasons = new Map(bundledOptionReasons.flatMap(({ questions, reasons }) =>
  questions.map(id => [id, reasons] as const),
));
const repeatedWrittenQuestions: Record<string, string> = {
  'CHM-XI-MODEL-2023-P2-q1': 'CHM-XI-MODEL-2026-P2-q1',
  'CHM-XI-MODEL-2023-P2-q3': 'CHM-XI-MODEL-2026-P2-q2',
  'CHM-XI-MODEL-2023-P2-q6': 'CHM-XI-MODEL-2026-P2-q6',
  'CHM-XI-MODEL-2023-P2-q4': 'CHM-XI-MODEL-2026-P2-q4',
  'CHM-XI-MODEL-2023-P2-q7b': 'CHM-XI-MODEL-2026-P2-q7b',
  'CHM-XI-2023-P2-q8a': 'CHM-XI-MODEL-2026-P2-q8a',
  'CHM-XI-2017-P2-q5': 'CHM-XI-MODEL-2026-P2-q3',
  'CHM-XI-2017-P2-q13a': 'CHM-XI-MODEL-2026-P2-q8b',
  'CHM-XI-2018-P2-q4': 'CHM-XI-MODEL-2026-P2-q2',
  'CHM-XI-2018-P2-q7': 'CHM-XI-MODEL-2026-P2-q4',
  'CHM-XI-2019-P2-q10a': 'CHM-XI-MODEL-2026-P2-q7a',
  'CHM-XI-2019-P2-q11a': 'CHM-XI-MODEL-2026-P2-q7b',
  'CHM-XII-MODEL-2023-P2-q1': 'CHM-XII-MODEL-2027-P2-q2',
  'CHM-XII-MODEL-2023-P2-q3': 'CHM-XII-MODEL-2027-P2-q4',
  'CHM-XII-2019-P2-q6': 'CHM-XII-MODEL-2027-P2-q4',
  'CHM-XII-2023-P2-q6': 'CHM-XII-MODEL-2027-P2-q7',
};

type ChemistryQuestion = {
  number: string;
  unit: number;
  page: number;
  image: string;
  marks?: number;
  slo?: string | null;
  level?: string;
  choice?: string | null;
  answer?: string;
  accepted?: string[];
  answerReview?: string;
  numerical?: boolean;
  extended?: boolean;
  originalPage?: number;
  section?: string;
  duplicateOf?: string;
};

type ChemistrySource = {
  code: string;
  grade: number;
  year: number;
  part: number;
  model: boolean;
  pdf: string;
  key?: string | null;
  marking?: string;
  totalMarks?: number;
  duration?: number;
  rubric?: string;
  questions: ChemistryQuestion[];
};
const sources: ChemistrySource[] = bundledPapers;

export const hsscChemistryPapers: PaperData[] = sources.map(source => {
  const first = source.part === 1;
  const roman = source.grade === 11 ? 'XI' : 'XII';
  const units = hsscChemistrySyllabus('akueb', source.grade, 'chemistry')!.units;
  const nineQuestions = source.code === 'CHM-XII-MODEL-2027-P2';
  const longQuestions = nineQuestions ? /^[89][ab]$/ : /^[78][ab]$/;
  const questions: QuestionData[] = source.questions.map(question => {
    const id = `${source.code}-q${question.number}`;
    const reviewedCode = reviewedSlos[source.code]?.[question.number];
    const unitNumber = reviewedCode ? Number(reviewedCode.split('.')[0]) : question.unit;
    const chapter = units.find(unit => unit.unitNumber === unitNumber);
    const newEdition = source.grade === 11 ? source.year >= 2026 : source.year >= 2027;
    const currentCode = reviewedCode ?? (newEdition ? question.slo : undefined);
    const currentSlo = chapter?.subtopics.flatMap(topic => topic.slos).find(slo => slo.code === currentCode);
    const marking = source.marking ? `${source.marking}#page=${question.page}` : undefined;
    const difficulty = question.level === 'K' ? 'R' : question.level;
    const review = reviewedAnswers[source.code]?.[question.number];
    const solution = workedSolutions[source.code]?.[question.number];
    const transcription = transcripts[source.code]?.[question.number];
    const choices = transcription?.choices;
    const needsTranscriptionReview = !transcription?.stem || transcription.needsReview ||
      (first && !['A', 'B', 'C', 'D'].every(letter => choices?.[letter]));
    const answer = needsTranscriptionReview || review?.answer === null ? undefined : question.answer ?? review?.answer;
    const reasons = optionReasons.get(id);
    const feedback = needsTranscriptionReview ? undefined : reasons ? hsscOptionFeedback(reasons, answer) : undefined;
    const reviewedCorrectReason = answer && review?.answer === answer && review.explanation
      ? [{ key: answer, reason: review.explanation }] : undefined;
    const questionText = transcription?.stem || `[Open Question ${question.number} in the original paper](${source.pdf}#page=${question.originalPage ?? question.page})`;
    return {
      id,
      questionNumber: question.number,
      questionText,
      questionType: first ? 'MULTIPLE_CHOICE' : (question.extended ?? longQuestions.test(question.number)) ? 'EXTENDED_RESPONSE' : 'CONSTRUCTED_RESPONSE',
      marks: question.marks ?? 1,
      difficulty,
      diagramBased: /!\[/.test(questionText) || Object.values(choices ?? {}).some(choice => /!\[/.test(choice)),
      topics: chapter ? [{ topic: { name: chapter.name, topicNumber: chapter.unitNumber } }] : [],
      sourceRegion: {
        current_slo: currentSlo?.code,
        current_mapping: chapter && currentSlo ? [{ code: currentSlo.code, description: currentSlo.description, topic: chapter.name, grade: source.grade }] : undefined,
        current_syllabus_reviewed: true,
        reviewed_duplicate_key: question.duplicateOf,
        ...(chapter ? {
          in_syllabus: true,
          chapter_mapping_verified: true,
          mapping_scope: { board: 'AKU-EB', grade: source.grade, subject: 'Chemistry' },
          chapter_name: chapter.name,
          chapter_href: `/akueb/${roman}/chemistry/syllabus#unit-${chapter.unitNumber}`,
        } : { out_of_syllabus: true }),
        slo: question.slo ?? undefined,
        cognitive_level: difficulty,
        pageNumber: question.originalPage ?? (marking ? undefined : question.page),
        assessmentSection: question.section,
        ...(first ? {
          choices,
          option_feedback: feedback?.option_feedback ?? reviewedCorrectReason,
          ...(answer ? {
            correct_answer: answer,
            official_answer: question.answer ? question.accepted?.join(', ') ?? question.answer : undefined,
            answer_origin: question.answer ? 'OFFICIAL_KEY_VERIFIED' : 'INDEPENDENTLY_WORKED',
            original_reference_source: question.answer ? source.key ?? undefined : undefined,
            original_reference_verified: Boolean(question.answer),
            explanation: review?.explanation ?? feedback?.explanation,
            accepted_options: question.accepted,
            score_accepted_options: Boolean(question.accepted?.length),
          } : {
            single_answer_review_required: true,
            official_answer: question.answer,
            original_reference_source: question.answer ? source.key ?? undefined : undefined,
            answer_review_note: needsTranscriptionReview ? 'Check the complete question and options in the original PDF.' : review?.explanation ?? question.answerReview ?? 'A verified answer key is pending for this paper.',
            explanation: needsTranscriptionReview ? 'Check the complete question and options in the original PDF.' : review?.explanation,
          }),
        } : {
          choice_instruction: question.choice ?? undefined,
          is_numerical: question.numerical,
          model_answer: solution,
          official_marking_notes: marking,
          emarkingExamples: marking ? [{ part: question.number, solution: '', pdf: marking }] : undefined,
        }),
      },
    };
  });
  return {
    id: source.code,
    paperCode: source.code,
    title: `Chemistry Class ${roman} ${source.model ? 'Model' : 'Annual'} ${source.year} · Paper ${first ? 'I' : 'II'}`,
    examYear: source.year,
    examType: source.model ? 'MODEL_EXAM' : 'ANNUAL',
    examSession: source.model ? 'Model Examination' : 'Annual Examination',
    totalMarks: source.totalMarks ?? (first ? 50 : 35),
    durationMinutes: source.duration ?? 90,
    markScalingNote: first && source.year >= 2021 && source.year <= 2022
      ? 'Questions 1–50 assess theory. The Board scaled those marks to 85. Questions 51–65 are the alternate-to-practical component.'
      : undefined,
    rubricInstruction: first ? undefined : source.rubric ?? (nineQuestions
      ? 'Answer all nine questions. For each of Questions 8 and 9, attempt one alternative.'
      : 'Answer all eight questions. For each of Questions 7 and 8, attempt one alternative.'),
    questionCount: first ? questions.length : new Set(questions.map(question => parseInt(question.questionNumber, 10))).size,
    fileUrl: source.pdf,
    markingGuideUrl: source.marking ?? undefined,
    academicClass: { name: 'Class ' + roman, level: source.grade },
    subject: { id: 'chemistry', name: 'Chemistry', code: 'CHM-' + roman },
    questions,
  };
});

export function hsscChemistryTabs(code: string | undefined) {
  const source = sources.find(paper => paper.code === code);
  if (!source) return undefined;
  const exam = sources.filter(paper => paper.grade === source.grade && paper.year === source.year && paper.model === source.model);
  return [
    ...exam.map(paper => ({ label: paper.part === 1 ? 'Paper I' : 'Paper II', href: '/past-papers/' + paper.code })),
    ...exam.flatMap(paper => paper.key ? [{ label: 'Official answer key (PDF)', href: paper.key }] : []),
    ...exam.flatMap(paper => paper.marking ? [{ label: 'E-marking notes (PDF)', href: paper.marking }] : []),
  ];
}

export function hsscChemistryAnnualReferences(grade: number) {
  return sources.filter(paper => !paper.model && paper.grade === grade).flatMap(paper => [
    ...(paper.key ? [{ label: 'Paper 1 keys', href: paper.key, year: paper.year }] : []),
    ...(paper.marking ? [{ label: 'Paper 2 E-marking', href: paper.marking, year: paper.year }] : []),
  ]);
}

export function hsscChemistryChapterMcqs(board: string, grade: number, subject: string, base: string): HsscMcqsData | null {
  const syllabus = hsscChemistrySyllabus(board, grade, subject);
  if (!syllabus) return null;
  const papers = hsscChemistryPapers.filter(paper => paper.academicClass.level === grade &&
    (paper.paperCode.endsWith('-P1') || paper.examType === 'MODEL_EXAM')).sort((a, b) => b.examYear - a.examYear)
    .map(paper => ({
      code: paper.paperCode,
      title: paper.title,
      session: paper.examType === 'MODEL_EXAM' ? `${paper.examYear} Model` : String(paper.examYear),
      year: paper.examType === 'MODEL_EXAM' ? null : paper.examYear,
      paper: paper.paperCode.endsWith('-P1') ? 'I' as const : 'II' as const,
      href: '/past-papers/' + paper.paperCode,
      questions: paper.questions.filter(question => question.questionType === 'MULTIPLE_CHOICE').map(question => ({
        ...question,
        topics: question.topics?.map(({ topic }) => ({ topic: { ...topic, topicNumber: String(topic.topicNumber) } })),
      })),
    }));
  return {
    papers,
    totalQuestions: papers.reduce((sum, paper) => sum + paper.questions.length, 0),
    units: syllabus.units.map(unit => ({
      unitNumber: unit.unitNumber,
      name: unit.name,
      topics: unit.subtopics.map(topic => topic.name),
      href: `${base}/mcqs/chapter-wise/${unit.unitNumber}`,
      groups: papers.map(paper => ({
        paperCode: paper.code,
        questionIds: paper.questions.filter(question => question.topics?.some(
          ({ topic }) => Number(topic.topicNumber) === unit.unitNumber,
        )).map(question => question.id),
      })),
    })),
  };
}

export function hsscChemistryChapterTheory(board: string, grade: number, subject: string): ChapterUnitData[] | null {
  const syllabus = hsscChemistrySyllabus(board, grade, subject);
  if (!syllabus) return null;
  const papers = hsscChemistryPapers.filter(paper => paper.academicClass.level === grade && paper.paperCode.endsWith('-P2'))
    .sort((a, b) => b.examYear - a.examYear);
  return syllabus.units.map(unit => {
    const assigned = papers.flatMap(paper => paper.questions.filter(question => question.topics?.[0]?.topic.topicNumber === unit.unitNumber)
      .map(question => {
        const region = question.sourceRegion;
        return {
          question,
          item: {
            id: question.id, questionNumber: question.questionNumber, sourceTitle: paper.title, examYear: paper.examYear,
            sourceHref: `/past-papers/${paper.paperCode}#question-${question.questionNumber}`,
            questionText: question.questionText, marks: question.marks, diagramUrl: region.diagramUrl,
            originalSlo: region.slo, currentSlo: region.current_slo ?? undefined,
            choiceInstruction: region.choice_instruction, modelAnswer: region.model_answer ?? '',
            solutionOrigin: region.model_answer ? 'independently_worked' : undefined, markingNotesHref: region.official_marking_notes,
          },
        };
      }));
    const available = assigned.filter(({ question }) => !repeatedWrittenQuestions[question.id]).map(entry => {
      const repetitions = assigned.filter(({ question }) => repeatedWrittenQuestions[question.id] === entry.question.id);
      return {
        ...entry,
        item: {
          ...entry.item,
          additionalSources: repetitions.map(({ item }) => ({ title: item.sourceTitle, href: item.sourceHref })),
          markingNotesHref: entry.item.markingNotesHref ?? repetitions.find(({ item }) => item.markingNotesHref)?.item.markingNotesHref,
        },
      };
    });
    return {
      unitNumber: unit.unitNumber, name: unit.name, subtopics: unit.subtopics.map(topic => topic.name),
      sloCount: unit.subtopics.reduce((sum, topic) => sum + topic.slos.length, 0),
      definitions: [],
      crqs: available.filter(({ question }) => question.questionType === 'CONSTRUCTED_RESPONSE').map(({ item }) => item),
      erqs: available.filter(({ question }) => question.questionType === 'EXTENDED_RESPONSE').map(({ item }) => item),
      numericals: available.filter(({ question }) => question.sourceRegion.is_numerical).map(({ item }) => ({
        ...item, problem: item.questionText,
        solution: item.modelAnswer || (item.markingNotesHref ? `[Open the official checking hints and worked examples](${item.markingNotesHref})` : ''),
      })),
    };
  });
}
