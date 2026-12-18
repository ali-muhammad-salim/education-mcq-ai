import reviewedData from '../data/hsscBIOReviewedSlos.json';
import xiMcqs from '@/data/biology/hssc_xi_2026_mcqs.json';
import xiiMcqs from '@/data/biology/hssc_xii_2026_mcqs.json';
import xiWritten from '@/data/biology/hssc_xi_2026_written.json';
import xiiWritten from '@/data/biology/hssc_xii_2026_written.json';
import { biologyAnnualFile, biology2026Notes } from '@/lib/hsscBiologyAnnualResources';
import { hsscBiologySyllabus } from '@/lib/hsscBiologySyllabus';
import { biologyXiAnnual2026Review } from '@/lib/hsscXiAnnualBiology';
import type { PaperData, QuestionData } from '@/lib/paperDataService';

const reviewedSlos: Record<string, Record<string, string>> = reviewedData;

const units = ([11, 12] as const).flatMap(grade =>
  hsscBiologySyllabus('akueb', grade, 'biology')!.units.map(unit => ({ ...unit, grade })));
const outcomes = new Map(units.flatMap(unit => unit.subtopics.flatMap(topic =>
  topic.slos.map(slo => [slo.code, { ...slo, topic: unit.name, grade: unit.grade }] as const))));

type Written = {
  number: string;
  page: number;
  marks: number;
  slos: string[];
  stem: string;
  solution: string;
  figure?: number;
  notesPage?: number;
};

function buildPaper(grade: 11 | 12, part: 1 | 2): PaperData {
  const roman = grade === 11 ? 'XI' : 'XII';
  const paperCode = `BIO-${roman}-2026-P${part}`;
  const first = part === 1;
  const notes = biology2026Notes(grade);
  const figureUrl = (figure?: number | null) => figure ? `/paper-crops/${paperCode}/q${figure}.webp` : undefined;
  function question(row: { number: string; page: number; stem: string; figure?: number | null },
    unitNumber: number, marks: number, region: QuestionData['sourceRegion'], codes: string[] = []): QuestionData {
    const unit = units.find(candidate => candidate.unitNumber === unitNumber);
    if (!unit) throw new Error(`Unknown Biology chapter ${unitNumber} in ${paperCode}`);
    const mapping = codes.map(code => {
      const outcome = outcomes.get(code);
      if (!outcome) throw new Error(`Unknown Biology syllabus outcome ${code} in ${paperCode}`);
      return outcome;
    });
    const alternative = /[ab]$/.test(row.number);
    const chapterClass = unit.grade === 11 ? 'XI' : 'XII';
    return {
      id: `${paperCode.toLowerCase()}-q${row.number}`,
      questionNumber: row.number,
      questionText: row.stem,
      questionType: first ? 'MULTIPLE_CHOICE' : alternative ? 'EXTENDED_RESPONSE' : 'CONSTRUCTED_RESPONSE',
      marks,
      isDiagram: Boolean(row.figure),
      diagramBased: Boolean(row.figure),
      topics: [{ topic: { name: unit.name, topicNumber: String(unitNumber) } }],
      slos: mapping.map(({ code, description }) => ({ slo: { code, description } })),
      sourceRegion: {
        ...region,
        pageNumber: row.page,
        diagramUrl: figureUrl(row.figure),
        chapter_mapping_verified: true,
        chapter_name: unit.name,
        chapter_href: `/akueb/${chapterClass}/biology/${first ? 'mcqs/chapter-wise' : alternative ? 'erqs' : 'crqs'}/${unitNumber}`,
        mapping_scope: { board: 'AKU-EB', grade: unit.grade, subject: 'Biology' },
        current_syllabus_reviewed: true,
        syllabus_reviewed: true,
        in_syllabus: true,
        current_slo: mapping[0]?.code,
        current_mapping: mapping,
        cognitive_level: mapping[0]?.cognitiveLevel,
        choice_instruction: alternative ? `${row.number.endsWith('a') ? 'EITHER' : 'OR'} · Attempt one alternative for Question ${parseInt(row.number, 10)}` : undefined,
      },
    };
  }

  const mcqs = grade === 11 ? xiMcqs : xiiMcqs;
  const written: Written[] = grade === 11 ? xiWritten : xiiWritten;
  const paper: PaperData = {
    id: paperCode, paperCode,
    title: `Biology Class ${roman} Annual 2026 · Paper ${first ? 'I' : 'II'}`,
    examYear: 2026, examType: 'ANNUAL', examSession: 'Annual Examination',
    academicClass: { name: `Class ${roman}`, level: grade },
    subject: { id: 'biology', name: 'Biology', code: `BIO-${roman}` },
    fileUrl: biologyAnnualFile(grade, 2026, first ? 'paper-i' : 'paper-ii'),
    durationMinutes: 90,
    totalMarks: first ? 50 : 35,
    printedCode: `H260${grade - 10}-19${grade - 10}11${part}0`,
    markingGuideUrl: !first ? notes.href : undefined,
    rubricInstruction: first ? undefined : grade === 11
      ? 'Answer all nine questions. Attempt one alternative each for Questions 8 and 9.'
      : 'Answer all eleven questions. Attempt one alternative each for Questions 10 and 11.',
    questions: first
      ? mcqs.map(row => {
        const code = reviewedSlos[paperCode]?.[row.number];
        return question(row, row.unit, 1, {
          choices: row.choices,
          correct_answer: row.answer ?? undefined,
          answer_origin: row.answer ? 'PROJECT_SOLVED' : undefined,
          explanation: row.explanation,
          single_answer_review_required: !row.answer,
          answer_review_note: row.answer ? undefined : row.explanation,
        }, code ? [code] : []);
      })
      : written.map(row => question(row, Number(row.slos[0].split('.')[0]), row.marks, {
        model_answer: row.solution,
        model_answer_origin: 'RiseLearner worked solution',
        original_reference_source: row.notesPage ? `${notes.fileUrl}#page=${row.notesPage}` : undefined,
        original_reference_verified: Boolean(row.notesPage),
      }, row.slos)),
  };
  if (grade !== 11) return paper;

  const reviewed = biologyXiAnnual2026Review.find(source => source.paperCode === paperCode);
  if (!reviewed) return paper;
  const originalByNumber = new Map(paper.questions.map(row => [row.questionNumber, row]));
  return {
    ...paper,
    questionCount: reviewed.questionCount,
    questions: reviewed.questions.map(row => {
      const original = originalByNumber.get(row.questionNumber);
      const unitNumber = Number(row.sourceRegion.current_slo?.split('.')[0]);
      const unit = units.find(candidate => candidate.unitNumber === unitNumber);
      return {
        ...row,
        id: original?.id ?? row.id.toLowerCase(),
        topics: unit ? [{ topic: { name: unit.name, topicNumber: String(unitNumber) } }] : original?.topics,
        slos: original?.slos,
        sourceRegion: {
          ...original?.sourceRegion,
          ...row.sourceRegion,
          diagramUrl: undefined,
          single_answer_review_required: undefined,
          answer_review_note: undefined,
          ...(first ? {} : {
            choice_instruction: original?.sourceRegion.choice_instruction,
          }),
        },
      };
    }),
  };
}

export const hsscBiology2026Papers = ([11, 12] as const).flatMap(grade =>
  ([1, 2] as const).map(part => buildPaper(grade, part)));
