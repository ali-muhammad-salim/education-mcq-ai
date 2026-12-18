import past2025 from '@/data/physics/ssc1_2025_past_mcqs.json';
import past2024 from '@/data/physics/ssc1_2024_past_mcqs.json';
import pastX2025 from '@/data/physics/ssc2_2025_past_mcqs.json';
import csPast2024 from '@/data/computer-science/ssc1_2024_past_mcqs.json';
import csPast2023 from '@/data/computer-science/ssc1_2023_past_mcqs.json';
import csPast2022 from '@/data/computer-science/ssc1_2022_past_mcqs.json';
import csPast2019 from '@/data/computer-science/ssc1_2019_past_mcqs.json';
import csPast2017 from '@/data/computer-science/ssc1_2017_past_mcqs.json';
import csXPast2024 from '@/data/computer-science/ssc2_2024_past_mcqs.json';
import csXPast2023 from '@/data/computer-science/ssc2_2023_past_mcqs.json';
import csXPast2022 from '@/data/computer-science/ssc2_2022_past_mcqs.json';
import csXPast2019 from '@/data/computer-science/ssc2_2019_past_mcqs.json';
import csXPast2017 from '@/data/computer-science/ssc2_2017_past_mcqs.json';
import chemPast2024 from '@/data/chemistry/ssc1_2024_past_mcqs.json';
import {
  annualOriginalReference,
  annualCurrentMapping,
  annual2024OriginalReference,
  annual2024CurrentMapping,
  annualX2025OriginalReference,
  annualX2025CurrentMapping,
  csAnnual2024AnswerReviews,
  csAnnual2023AnswerReviews,
  csAnnual2022AnswerReviews,
  csAnnualX2024AnswerReviews,
  csAnnualX2023AnswerReviews,
  csAnnualX2019AnswerReviews,
} from '@/lib/legacyPaperEvidence';
import {
  physicsIxWorkshop,
  physicsIxWorkshopChapterMcqs,
  physicsIxWorkshopDuplicateKey,
} from '@/lib/physicsIxWorkshop';
import { physicsIx2026ChapterMcqs } from '@/lib/physicsIx2026Papers';
import { physicsX2017ChapterMcqs } from '@/lib/physicsX2017Papers';
import { physicsX2018ChapterMcqs } from '@/lib/physicsX2018Papers';
import { physicsX2019ChapterMcqs, physicsX2019ModelDuplicateKeys } from '@/lib/physicsX2019Papers';
import { physicsX2021ChapterMcqs, physicsX2021ModelDuplicateKeys } from '@/lib/physicsX2021Paper';
import { physicsX2022ChapterMcqs } from '@/lib/physicsX2022Paper';
import { physicsX2023ChapterMcqs } from '@/lib/physicsX2023Papers';
import { physicsX2024ChapterMcqs } from '@/lib/physicsX2024Papers';
import { physicsX2026ChapterMcqs } from '@/lib/physicsX2026Papers';
import { physicsIx2023ChapterMcqs } from '@/lib/physicsIx2023Papers';
import { physicsIx2019ChapterMcqs } from '@/lib/physicsIx2019Papers';
import { physicsIx2018ChapterMcqs } from '@/lib/physicsIx2018Papers';
import { physicsIx2017ChapterMcqs } from '@/lib/physicsIx2017Papers';
import { physicsIx2022ChapterMcqs } from '@/lib/physicsIx2022Paper';
import { physicsIx2021ChapterMcqs } from '@/lib/physicsIx2021Paper';
import { physicsSupplementaryQuestions } from '@/lib/physicsSupplementaryQuestions';
import { sscComputerScienceMcqReview } from '@/lib/sscComputerScienceMcqReview';
import { sscComputerScienceMapping, sscComputerScienceUnits } from '@/lib/sscComputerScienceSyllabus';

export type SscMcqItem = Record<string, any>;

export interface PreloadedSscMcqData {
  mappedModelPool: SscMcqItem[];
  mapped2025Pool: SscMcqItem[];
  mapped2024Pool: SscMcqItem[];
  mapped2023Pool: SscMcqItem[];
  mapped2022Pool: SscMcqItem[];
  mapped2019Pool: SscMcqItem[];
  mapped2017Pool: SscMcqItem[];
  physicsAnnual: SscMcqItem[];
  workshopChapterMcqs: SscMcqItem[];
  extraChapterQuestions: SscMcqItem[];
  csUnitTopics: Record<number, string>;
  duplicateKeys: Record<string, string>;
}

export interface LoadSscMcqOptions {
  boardId?: string;
  useReviewedLegacy?: boolean;
  modelQuestions?: SscMcqItem[];
  annualQuestions?: SscMcqItem[];
}

const COGNITIVE_LABELS: Record<string, string> = {
  K: 'Remembering',
  U: 'Understanding',
  A: 'Application',
};

function normalizeClassRoman(classSlug: string): 'IX' | 'X' | null {
  const normalized = classSlug.trim().toUpperCase();
  if (normalized === 'IX' || normalized === '9' || normalized === 'SSC-I' || normalized === 'SSC-1') return 'IX';
  if (normalized === 'X' || normalized === '10' || normalized === 'SSC-II' || normalized === 'SSC-2') return 'X';
  return null;
}

function normalizeCognitive(level: unknown): unknown {
  if (typeof level !== 'string') return level;
  return COGNITIVE_LABELS[level] || level;
}

export function loadSscMcqDataForSubject(
  classSlug: string,
  subjectSlug: string,
  options: LoadSscMcqOptions = {},
): PreloadedSscMcqData {
  const classRoman = normalizeClassRoman(classSlug);
  const slug = subjectSlug.trim().toLowerCase();
  const isCs = slug === 'computer-science';
  const isChem = slug === 'chemistry';
  const isMath = slug === 'mathematics';
  const isPhysics = !isCs && !isChem && !isMath;
  const boardId = options.boardId ?? 'akueb';
  const useReviewedLegacy = options.useReviewedLegacy ?? false;
  const subjPrefix = isChem ? 'CHM' : isMath ? 'MTH' : isCs ? 'CS' : 'PHY';

  const eligibleMcqs = (items: SscMcqItem[], year?: number): SscMcqItem[] => {
    if (!isCs || !classRoman) return items;
    return items.flatMap(q => {
      const code = `CS-${classRoman}${year ? `-${year}` : ''}-P1`;
      return sscComputerScienceMcqReview(code, q.questionNumber)
        ? []
        : [{
            ...q,
            ...sscComputerScienceMapping(code, q.questionNumber, q.out_of_syllabus ? null : q.current_slo, q.stem),
          }];
    });
  };

  const rawModel = options.modelQuestions ?? [];
  const mappedModelPool = classRoman
    ? eligibleMcqs(rawModel).map(q => ({
        ...q,
        paperCode: `${subjPrefix}-${classRoman}-P1`,
        sourceTitle: 'Model Paper 1',
        questionNumber: Number(q.questionNumber),
        rawQuestionNumber: Number(q.questionNumber),
        cognitiveLevel: normalizeCognitive(q.cognitiveLevel),
      }))
    : [];

  const active2025Raw: SscMcqItem[] =
    classRoman === 'X' && isPhysics && (!options.annualQuestions || options.annualQuestions.length === 0)
      ? (pastX2025 as SscMcqItem[])
      : options.annualQuestions !== undefined
        ? options.annualQuestions
        : isPhysics && classRoman === 'IX'
          ? (past2025 as SscMcqItem[])
          : [];

  const mapped2025Pool =
    classRoman && active2025Raw.length > 0
      ? eligibleMcqs(active2025Raw, 2025).map(q => ({
          ...q,
          ...(isPhysics
            ? (classRoman === 'IX'
                ? annualOriginalReference(q.questionNumber)
                : annualX2025OriginalReference(q.questionNumber))
            : {}),
          ...(q.answer_review_note ? { answer_review_note: q.answer_review_note } : {}),
          ...(isPhysics && useReviewedLegacy
            ? (classRoman === 'IX'
                ? annualCurrentMapping(q.questionNumber, q.stem)
                : annualX2025CurrentMapping(q.questionNumber, q.stem))
            : {}),
          paperCode: `${subjPrefix}-${classRoman}-2025-P1`,
          sourceTitle: '2025 · Annual · Paper 1',
          examYear: 2025,
          questionNumber: Number(q.questionNumber),
          rawQuestionNumber: Number(q.questionNumber),
          cognitiveLevel: normalizeCognitive(q.cognitiveLevel),
        }))
      : [];

  const active2024Raw: SscMcqItem[] = !classRoman
    ? []
    : isCs
      ? eligibleMcqs((classRoman === 'IX' ? csPast2024 : csXPast2024) as SscMcqItem[], 2024)
      : isChem
        ? (classRoman === 'IX' ? (chemPast2024 as SscMcqItem[]) : [])
        : isMath
          ? []
          : (classRoman === 'IX' ? (past2024 as SscMcqItem[]) : []);

  const mapped2024Pool =
    classRoman && active2024Raw.length > 0
      ? active2024Raw.map(q => ({
          ...q,
          ...(isPhysics && classRoman === 'IX' ? annual2024OriginalReference(q.questionNumber) : {}),
          ...(isCs && classRoman === 'IX' && csAnnual2024AnswerReviews[Number(q.questionNumber)]
            ? { answer_review_note: csAnnual2024AnswerReviews[Number(q.questionNumber)] }
            : {}),
          ...(isCs && classRoman === 'X' && csAnnualX2024AnswerReviews[Number(q.questionNumber)]
            ? { answer_review_note: csAnnualX2024AnswerReviews[Number(q.questionNumber)] }
            : {}),
          ...(isPhysics && classRoman === 'IX' && useReviewedLegacy
            ? annual2024CurrentMapping(q.questionNumber, q.stem)
            : {}),
          paperCode: `${subjPrefix}-${classRoman}-2024-P1`,
          sourceTitle: '2024 · Annual · Paper 1',
          examYear: 2024,
          questionNumber: Number(q.questionNumber),
          rawQuestionNumber: Number(q.questionNumber),
          cognitiveLevel: normalizeCognitive(q.cognitiveLevel),
        }))
      : [];

  const active2023Raw = isCs && classRoman
    ? eligibleMcqs((classRoman === 'IX' ? csPast2023 : csXPast2023) as SscMcqItem[], 2023)
    : [];
  const mapped2023Pool = isCs && classRoman && active2023Raw.length > 0
    ? active2023Raw.map(q => ({
        ...q,
        ...(classRoman === 'IX' && csAnnual2023AnswerReviews[Number(q.questionNumber)]
          ? { answer_review_note: csAnnual2023AnswerReviews[Number(q.questionNumber)] }
          : {}),
        ...(classRoman === 'X' && csAnnualX2023AnswerReviews[Number(q.questionNumber)]
          ? { answer_review_note: csAnnualX2023AnswerReviews[Number(q.questionNumber)] }
          : {}),
        paperCode: `CS-${classRoman}-2023-P1`,
        sourceTitle: '2023 · Annual · Paper 1',
        examYear: 2023,
        questionNumber: Number(q.questionNumber),
        rawQuestionNumber: Number(q.questionNumber),
        cognitiveLevel: normalizeCognitive(q.cognitiveLevel),
      }))
    : [];

  const active2022Raw = isCs && classRoman
    ? eligibleMcqs((classRoman === 'IX' ? csPast2022 : csXPast2022) as SscMcqItem[], 2022)
    : [];
  const mapped2022Pool = isCs && classRoman && active2022Raw.length > 0
    ? active2022Raw.map(q => ({
        ...q,
        ...(classRoman === 'IX' && csAnnual2022AnswerReviews[Number(q.questionNumber)]
          ? { answer_review_note: csAnnual2022AnswerReviews[Number(q.questionNumber)] }
          : {}),
        paperCode: `CS-${classRoman}-2022-P1`,
        sourceTitle: '2022 · Annual · Paper 1 (Theory + ATP)',
        examYear: 2022,
        questionNumber: Number(q.questionNumber),
        rawQuestionNumber: Number(q.questionNumber),
        cognitiveLevel: normalizeCognitive(q.cognitiveLevel),
      }))
    : [];

  const active2019Raw = isCs && classRoman
    ? eligibleMcqs((classRoman === 'IX' ? csPast2019 : csXPast2019) as SscMcqItem[], 2019)
    : [];
  const mapped2019Pool = isCs && classRoman && active2019Raw.length > 0
    ? active2019Raw.map(q => ({
        ...q,
        ...(classRoman === 'X' && csAnnualX2019AnswerReviews[Number(q.questionNumber)]
          ? { answer_review_note: csAnnualX2019AnswerReviews[Number(q.questionNumber)] }
          : {}),
        paperCode: `CS-${classRoman}-2019-P1`,
        sourceTitle: '2019 · Annual · Paper 1',
        examYear: 2019,
        questionNumber: Number(q.questionNumber),
        rawQuestionNumber: Number(q.questionNumber),
        cognitiveLevel: normalizeCognitive(q.cognitiveLevel),
      }))
    : [];

  const active2017Raw = isCs && classRoman
    ? eligibleMcqs((classRoman === 'IX' ? csPast2017 : csXPast2017) as SscMcqItem[], 2017)
    : [];
  const mapped2017Pool = isCs && classRoman && active2017Raw.length > 0
    ? active2017Raw.map(q => ({
        ...q,
        paperCode: `CS-${classRoman}-2017-P1`,
        sourceTitle: '2017 · Annual · Paper 1',
        examYear: 2017,
        questionNumber: Number(q.questionNumber),
        rawQuestionNumber: Number(q.questionNumber),
        cognitiveLevel: normalizeCognitive(q.cognitiveLevel),
      }))
    : [];

  const physicsAnnual: SscMcqItem[] = !isPhysics || !classRoman
    ? []
    : classRoman === 'IX'
      ? [
          ...physicsIx2026ChapterMcqs,
          ...physicsIx2023ChapterMcqs,
          ...physicsIx2022ChapterMcqs,
          ...physicsIx2021ChapterMcqs,
          ...physicsIx2019ChapterMcqs,
          ...physicsIx2018ChapterMcqs,
          ...physicsIx2017ChapterMcqs,
        ]
      : [
          ...physicsX2026ChapterMcqs,
          ...physicsX2024ChapterMcqs,
          ...physicsX2023ChapterMcqs,
          ...physicsX2022ChapterMcqs,
          ...physicsX2021ChapterMcqs,
          ...physicsX2019ChapterMcqs,
          ...physicsX2018ChapterMcqs,
          ...physicsX2017ChapterMcqs,
        ];

  const workshopChapterMcqs: SscMcqItem[] =
    isPhysics && boardId === 'akueb' && classRoman === 'IX'
      ? [...physicsIxWorkshopChapterMcqs]
      : [];

  const extraChapterQuestions: SscMcqItem[] =
    isPhysics && boardId === 'akueb' && classRoman === 'X'
      ? [...physicsSupplementaryQuestions]
      : [];

  const csUnitTopics: Record<number, string> = {};
  if (isCs && classRoman) {
    const units = sscComputerScienceUnits[classRoman === 'IX' ? 9 : 10];
    for (const item of units) {
      csUnitTopics[item.unitNumber] = item.subtopics.map(topic => topic.name).join(' · ');
    }
  }

  const duplicateKeys: Record<string, string> = {};
  if (isPhysics && classRoman === 'IX') {
    const candidates: Array<[string, number]> = [
      [physicsIxWorkshop.quizCode, 31],
      [physicsIxWorkshop.quizCode, 33],
      [physicsIxWorkshop.quizCode, 37],
      [physicsIxWorkshop.quizCode, 46],
      ['PHY-IX-2018-P1', 10],
      ['PHY-IX-2022-P1', 32],
      ['PHY-IX-2024-P1', 36],
      ['PHY-IX-2025-P1', 38],
    ];
    for (const [paperCode, qNum] of candidates) {
      const key = physicsIxWorkshopDuplicateKey(paperCode, qNum);
      if (key) duplicateKeys[`${paperCode}:${qNum}`] = key;
    }
  } else if (isPhysics && classRoman === 'X') {
    for (const [qNum, key] of Object.entries(physicsX2019ModelDuplicateKeys)) {
      if (key) duplicateKeys[`PHY-X-P1:${qNum}`] = key;
    }
    for (const [qNum, key] of Object.entries(physicsX2021ModelDuplicateKeys)) {
      if (key) duplicateKeys[`PHY-X-P1:${qNum}`] = key;
    }
  }

  return {
    mappedModelPool,
    mapped2025Pool,
    mapped2024Pool,
    mapped2023Pool,
    mapped2022Pool,
    mapped2019Pool,
    mapped2017Pool,
    physicsAnnual,
    workshopChapterMcqs,
    extraChapterQuestions,
    csUnitTopics,
    duplicateKeys,
  };
}
