import { Prisma, QuizSetting } from '@prisma/client';
import prisma from '@/lib/prisma';
import { ApiError } from '@/lib/api';
import { AuthUser } from '@/lib/auth';
import { getAllStandardPapers, getFallbackPaper, type QuestionData } from '@/lib/paperDataService';
import { lockedTransaction } from '@/repositories/transaction';
import { saveAnswerSchema } from '@/lib/validations/assessment';
import { FrozenQuestion, answerFeedback, gradeAnswer, hasAnswer, normalizeQuestion, shouldIncludeQuestionReveal, snapshotSchema, studentQuestion } from './scoring';
import { z } from 'zod';
import { randomInt, createHash } from 'node:crypto';
import { paperAnswer, paperChoices, paperScoringAnswers } from '@/lib/paperPresentation';
import {publicMaterialWhere} from '@/lib/materialVisibility';
import {mappedChapterGroups,mappedChapterQuestions,sourceChoiceContent,chapterPaperWhere,chapterPaperIsPublished} from '@/services/materials/practice';
import { publishedAnswerDecisions } from '@/services/materials/legacy-answer-review';
import { applyAnswerDecision, legacyAnswerCases } from '@/lib/legacyAnswerReview';
import { physicsUnit16Resource } from '@/lib/physicsUnit16Resource';
import { physicsIxWorkshop, physicsIxWorkshopChapterMcqs, physicsIxWorkshopDuplicateKey, physicsIxWorkshopQuestions } from '@/lib/physicsIxWorkshop';
import { physicsUnit16ChapterQuestions } from '@/lib/physicsUnit16Questions';
import { includesPhysicsSupplementaryQuestions, physicsSupplementaryQuestions } from '@/lib/physicsSupplementaryQuestions';
import { physicsUnit17Resource } from '@/lib/physicsUnit17Resources';
import { sscComputerScienceMcqReview } from '@/lib/sscComputerScienceMcqReview';
import { groupDuplicateQuestions, uniqueQuestions } from '@/lib/uniqueQuestions';
import { hsscBiologyModelQuizPaper } from '@/lib/hsscBiologyModelPapers';
import { englishQuizPaper } from '@/lib/sscEnglish';
import paperSourceMetadata from '@/data/paper_source_metadata.json';

export function officialPaperDurationMin(
  paperCode: string,
  paper: { durationMinutes?: number } | null | undefined,
  questionCount: number,
  options: { isSubset?: boolean; defaultOfficialFallback?: number } = {},
): number {
  if (!options.isSubset) {
    if (typeof paper?.durationMinutes === 'number' && paper.durationMinutes > 0) {
      return paper.durationMinutes;
    }
    const metaDuration = (paperSourceMetadata as Record<string, { durationMinutes?: number }>)[paperCode]?.durationMinutes;
    if (typeof metaDuration === 'number' && metaDuration > 0) {
      return metaDuration;
    }
    if (typeof options.defaultOfficialFallback === 'number' && options.defaultOfficialFallback > 0) {
      return options.defaultOfficialFallback;
    }
  }
  return questionCount <= 15 ? 20 : 55;
}

export const quizInclude = { settings: true, questions: { orderBy: { orderIndex: 'asc' as const } }, teacher: { select: { name: true } } } satisfies Prisma.QuizInclude;
export type LoadedQuiz = Prisma.QuizGetPayload<{ include: typeof quizInclude }>;
const practiceCodes: Record<string, string> = {
  'SAMPLE-QUIZ-PHY-9': 'PHY-IX-P1', 'SAMPLE-QUIZ-PHY-10': 'PHY-X-P1',
  'SAMPLE-QUIZ-KINEMATICS': 'PHY-IX-P1', 'SAMPLE-QUIZ-WAVES': 'PHY-X-P1',
};
const allowedPractice = new Set(['PHY-IX-P1', 'PHY-IX-P2', 'PHY-X-P1', 'PHY-X-P2', 'PHY-IX-2025-P1', 'PHY-IX-2025-P2', 'PHY-IX-2024-P1', 'PHY-IX-2024-P2', 'PHY-X-2025-P1', 'PHY-X-2025-P2', 'CS-IX-P1', 'CS-IX-P2', 'CS-X-P1', 'CS-X-P2', 'CS-IX-2025-P1', 'CS-IX-2025-P2', 'CS-IX-2024-P1', 'CS-IX-2024-P2', 'CS-IX-2023-P1', 'CS-IX-2023-P2', 'CS-IX-2022-P1', 'CS-IX-2019-P1', 'CS-IX-2019-P2', 'CS-IX-2018-P2', 'CS-IX-2017-P1', 'CS-IX-2017-P2', 'CS-X-2025-P1', 'CS-X-2025-P2', 'CS-X-2024-P1', 'CS-X-2024-P2', 'CS-X-2023-P1', 'CS-X-2023-P2', 'CS-X-2022-P1', 'CS-X-2019-P1', 'CS-X-2019-P2', 'CS-X-2018-P2', 'CS-X-2017-P1', 'CS-X-2017-P2']);

export function gradablePracticeQuestions(paperCode: string, questions: QuestionData[]) {
  return questions.filter(q => !sscComputerScienceMcqReview(paperCode, q.questionNumber) &&
    (q.questionType !== 'MULTIPLE_CHOICE' || !!paperAnswer(q.sourceRegion, paperChoices(q.sourceRegion.choices))));
}

// Source JSON can represent an absent diagram as null; assessment input uses
// omitted optional fields. Normalize at this boundary, keeping teacher input strict.
export function sourcePracticeQuestion(q: QuestionData) {
  const meta = q.sourceRegion;
  const choices = paperChoices(meta.choices), correct = paperScoringAnswers(meta, choices);
  const fbList = Array.isArray(meta.option_feedback) ? meta.option_feedback : [];
  return normalizeQuestion({
    questionType: q.questionType === 'MULTIPLE_CHOICE' ? 'MCQ_SINGLE' : 'LONG_ANSWER',
    provenance: 'PAST_PAPER',
    acceptAnyCorrectOption: correct.length > 1 ? true : undefined,
    stemText: meta.quiz_stem ?? q.questionText, marks: q.marks || 1, difficulty: q.difficulty,
    cognitiveLevel: typeof meta.cognitive_level === 'string' ? meta.cognitive_level : undefined,
    explanation: typeof meta.explanation === 'string' ? meta.explanation : undefined,
    diagramUrl: typeof meta.diagramUrl === 'string' ? meta.diagramUrl : undefined,
    options: Object.entries(choices).map(([id, text]) => {
      const fbItem = fbList.find(item => item.key.toUpperCase() === id.toUpperCase());
      return { id, text, isCorrect: correct.includes(id), ...(fbItem?.reason ? { feedback: fbItem.reason } : {}) };
    }),
    rubric: meta.rubric ? JSON.stringify(meta.rubric) : undefined,
  });
}

function supplementaryPracticeQuestion(question: typeof physicsSupplementaryQuestions[number]) {
  return normalizeQuestion({
    questionType: 'MCQ_SINGLE',
    stemText: question.stem,
    topicName: question.unitNumber === physicsUnit17Resource.unit ? physicsUnit17Resource.title : 'D.C. Circuits',
    provenance: 'IMPORTED',
    explanation: question.explanation,
    options: Object.entries(question.options).map(([id, text]) => ({
      id,
      text,
      isCorrect: id === question.correctOption,
    })),
  });
}

const parsedSnapshotCache = new Map<string, FrozenQuestion[]>();
const practiceQuizCache = new Map<string, { quiz: LoadedQuiz; expiresAt: number }>();
function getParsedSnapshot(attemptId: string, rawSnapshot: Prisma.JsonValue | null, fallbackQuiz?: LoadedQuiz): FrozenQuestion[] {
  const cached = parsedSnapshotCache.get(attemptId);
  if (cached) return cached;
  const parsed = snapshotSchema.parse(rawSnapshot ?? (fallbackQuiz ? freeze(fallbackQuiz) : []));
  if (parsedSnapshotCache.size > 2048) parsedSnapshotCache.clear();
  parsedSnapshotCache.set(attemptId, parsed);
  return parsed;
}

export async function resolveQuiz(identifier: string): Promise<LoadedQuiz> {
  const cacheKey = identifier.toUpperCase();
  if (!process.env.VITEST) {
    const hit = practiceQuizCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) return hit.quiz;
  }
  if (cacheKey.startsWith('SSC~')) {
    const core = await (await import('./coreAssessment')).coreAssessment(identifier);
    if (!core) throw new ApiError(404,'QUIZ_NOT_FOUND','No scored questions match this selection.');
    const id = 'practice-ssc-' + createHash('sha256').update(JSON.stringify(core)).digest('hex').slice(0,24);
    const existing = await prisma.quiz.findUnique({where:{id},include:quizInclude});
    if (existing) return existing;
    return lockedTransaction(async tx => {
      // Setup, preview and recovery may all request the first copy concurrently.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))::text`;
      const ready = await tx.quiz.findUnique({where:{id},include:quizInclude});
      if (ready) return ready;
      const owner = await tx.user.upsert({
        where:{email:'practice-content@system.invalid'},update:{name:'Practice Library'},
        create:{email:'practice-content@system.invalid',name:'Practice Library',role:'TEACHER',status:'SUSPENDED'},
      });
      return tx.quiz.create({
        include:quizInclude,
        data:{
          id,code:id,teacherId:owner.id,title:core.title,status:'PUBLISHED',visibility:'PUBLIC',
          durationMin:50,totalMarks:core.questions.length,
          questions:{create:core.questions.map((questionData,i)=>({orderIndex:i+1,marks:1,questionData}))},
          settings:{create:{maxAttempts:100,allowRetries:true,showCorrectAnswers:true,immediateFeedback:true,tabMonitoringEnabled:false}},
        },
      });
    });
  }
  const chapter=/^CURRICULUM:([^:]{1,100}):(ALL|R|U|A|DIAGRAM)$/i.exec(identifier);
  if(chapter){
    const {topic,questions}=await mappedChapterQuestions(chapter[1],chapter[2].toUpperCase());
    if(!questions.length)throw new ApiError(404,'CHAPTER_QUESTIONS_UNAVAILABLE','No reviewed questions are available for this chapter filter.');
    const content = uniqueQuestions(questions).map(question =>
      sourceChoiceContent(question.pastPaper.sourceHash === null && !question.pastPaper.sourceDocumentId
        ? { ...question, id: undefined }
        : question),
    );
    const hash=(await import('node:crypto')).createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0,24);
    const id='practice-chapter-'+hash;
    const owner=await prisma.user.upsert({where:{email:'practice-content@system.invalid'},update:{},create:{email:'practice-content@system.invalid',name:'Practice Library',role:'TEACHER',status:'SUSPENDED'}});
    return prisma.quiz.upsert({where:{id},update:{},include:quizInclude,create:{id,code:id,teacherId:owner.id,subjectId:topic.syllabusVersion.subjectId,classId:topic.syllabusVersion.subject.classId,title:topic.name+' — mapped past questions',status:'PUBLISHED',visibility:'PUBLIC',durationMin:50,totalMarks:content.reduce((s,q)=>s+q.marks,0),questions:{create:content.map((q,i)=>({orderIndex:i+1,marks:q.marks,questionData:q}))},settings:{create:{maxAttempts:100,allowRetries:true,showCorrectAnswers:true,immediateFeedback:true,tabMonitoringEnabled:false}}}});
  }
  const quiz = await prisma.quiz.findFirst({ where: { OR: [{ id: identifier }, { code: identifier.toUpperCase() }] }, include: quizInclude });
  if (quiz) return quiz;
  const key = identifier.toUpperCase();
  if (key === physicsUnit16Resource.quizCode) {
    const questions = uniqueQuestions(physicsUnit16ChapterQuestions).map((question, index) => ({
      orderIndex: index + 1,
      marks: 1,
      questionData: supplementaryPracticeQuestion(question),
    }));
    const revision = createHash('sha256').update(JSON.stringify(questions)).digest('hex').slice(0, 16);
    const id = 'practice-' + key + '-' + revision;
    const owner = await prisma.user.upsert({
      where: { email: 'practice-content@system.invalid' },
      update: {},
      create: { email: 'practice-content@system.invalid', name: 'Practice Library', role: 'TEACHER', status: 'SUSPENDED' },
    });
    return prisma.quiz.upsert({
      where: { id },
      update: {},
      include: quizInclude,
      create: {
        id, code: id, teacherId: owner.id, title: 'Class 10 Physics · Unit 16 D.C. Circuits Practice',
        status: 'PUBLISHED', visibility: 'PUBLIC', durationMin: 40, totalMarks: questions.length,
        questions: { create: questions },
        settings: { create: { maxAttempts: 100, allowRetries: true, showCorrectAnswers: true, immediateFeedback: true, tabMonitoringEnabled: false } },
      },
    });
  }
  // Support multi-paper Unit / Chapter / Cognitive timed quizzes (Model + 2025 + 2024)
  const unitMatch = /^(PHY|CS|CHM|MTH)-(IX|X)-UNIT-(\d{1,2})-(ALL|PAST)-(ALL|R|U|A|DIAGRAM)$/.exec(key);
  if (unitMatch) {
    const [, subjPrefix, roman, unitNumStr, mode, cogFilter] = unitMatch;
    const unitNum = Number(unitNumStr);
    const paperCodes = subjPrefix === 'MTH' ? [] : subjPrefix === 'CHM'
      ? getAllStandardPapers().filter(p => /^CHM-(IX|X)(-20\d{2})?-P1$/.test(p.paperCode) && (mode !== 'PAST' || /-\d{4}-/.test(p.paperCode))).map(p => p.paperCode)
      : subjPrefix === 'CS'
      ? getAllStandardPapers().filter(p => /^CS-(IX|X)-(?:\d{4}-)?P1$/.test(p.paperCode) && (mode !== 'PAST' || /-\d{4}-/.test(p.paperCode))).map(p => p.paperCode)
      : roman === 'IX'
        ? [...(mode === 'PAST' ? [] : ['PHY-IX-P1']), 'PHY-IX-2026-P1', 'PHY-IX-2025-P1', 'PHY-IX-2024-P1', 'PHY-IX-2023-P1', 'PHY-IX-2022-P1', 'PHY-IX-2021-P1', 'PHY-IX-2019-P1', 'PHY-IX-2018-P1', 'PHY-IX-2017-P1']
        : [...(mode === 'PAST' ? [] : ['PHY-X-P1']), 'PHY-X-2026-P1', 'PHY-X-2025-P1', 'PHY-X-2024-P1', 'PHY-X-2023-P1', 'PHY-X-2022-P1', 'PHY-X-2021-P1', 'PHY-X-2019-P1', 'PHY-X-2018-P1', 'PHY-X-2017-P1'];
    const includeWorkshop = subjPrefix === 'PHY' && roman === 'IX' && mode === 'ALL';
    const allQuestions = paperCodes.flatMap(code => gradablePracticeQuestions(code, getFallbackPaper(code)?.questions || []).map(question => {
      const duplicateKey = includeWorkshop && physicsIxWorkshopDuplicateKey(code, question.questionNumber);
      return duplicateKey ? { ...question, sourceRegion: { ...question.sourceRegion, current_syllabus_reviewed: true, reviewed_duplicate_key: duplicateKey } } : question;
    })).filter(q => subjPrefix !== 'CHM' || (q.sourceRegion.mapping_review_source_sha256 && q.sourceRegion.current_slo && q.sourceRegion.mapping_scope?.grade === (roman === 'IX' ? 9 : 10)));
    if (includeWorkshop) allQuestions.push(...physicsIxWorkshopChapterMcqs);
    if (subjPrefix === 'MTH') {
      const groups = await mappedChapterGroups('AKU-EB', roman === 'IX' ? 9 : 10, 'Mathematics');
      allQuestions.push(...groups.flatMap(group => group.questions)
        .filter(q => (!unitNum || q.unitNumber === unitNum) && (mode !== 'PAST' || q.examYear))
        .map((q): QuestionData => ({
          id: q.id, questionNumber: q.rawQuestionNumber, questionText: q.stem,
          questionType: 'MULTIPLE_CHOICE', marks: q.marks, diagramBased: q.diagramBased,
          difficulty: q.cognitiveLevel, sourceRegion: { ...q.sourceRegion, choices: q.options },
        })));
    }
    const filtered = allQuestions.filter(q => {
      if (subjPrefix === 'PHY' && roman === 'X' && q.sourceRegion.mapping_status === 'NO_DIRECT_OUTCOME') return false;
      if (subjPrefix === 'CS') {
        if (!q.sourceRegion.current_mapping?.some(outcome =>
          outcome.grade === (roman === 'IX' ? 9 : 10) && (!unitNum || Number(outcome.code.split('.')[0]) === unitNum)
        )) return false;
      } else if (unitNum > 0 && subjPrefix !== 'MTH') {
        const qTopicNum = Number(q.topics?.[0]?.topic?.topicNumber || 0);
        if (qTopicNum !== unitNum) return false;
      }
      if (cogFilter === 'DIAGRAM') return Boolean(q.diagramBased || q.sourceRegion?.diagramUrl);
      if (cogFilter !== 'ALL') {
        if (subjPrefix === 'MTH') return q.difficulty?.[0] === cogFilter && q.difficulty !== 'Unspecified';
        const qCog = (q.difficulty || q.sourceRegion?.cognitive_level || 'U').toUpperCase();
        const normalizedCog = qCog.startsWith('R') || qCog === 'K' ? 'R' : qCog.startsWith('A') ? 'A' : 'U';
        if (normalizedCog !== cogFilter) return false;
      }
      return true;
    });
    const includeNotes = includesPhysicsSupplementaryQuestions(key);
    const notes = includeNotes
      ? physicsSupplementaryQuestions
        .filter(q => (unitNum === 0 || q.unitNumber === unitNum) && (cogFilter === 'ALL' || q.cognitiveLevel[0] === cogFilter))
      : [];
    const candidates = [
      ...filtered.map(question => ({ question, build: () => ({
        ...sourcePracticeQuestion(question),
        ...(question.id.startsWith(physicsIxWorkshop.quizCode + '-q') && { provenance: 'IMPORTED' as const }),
      }) })),
      ...notes.map(question => ({ question, build: () => ({ ...supplementaryPracticeQuestion(question), cognitiveLevel: question.cognitiveLevel }) })),
    ];
    const content = groupDuplicateQuestions(candidates, entry => entry.question).map(([entry]) => entry.build());
    if (!content.length) throw new ApiError(404, 'QUIZ_NOT_FOUND', 'No practice questions found for this unit filter.');
    const questions = content.map((q, i) => ({ orderIndex: i + 1, marks: q.marks, questionData: q }));
    const revision = (includeNotes ? '-NOTES-' : '-') + createHash('sha256').update(JSON.stringify(questions)).digest('hex').slice(0, 16);
    const owner = await prisma.user.upsert({ where: { email: 'practice-content@system.invalid' }, update: {}, create: { email: 'practice-content@system.invalid', name: 'Practice Library', role: 'TEACHER', status: 'SUSPENDED' } });
    const subjTitle = subjPrefix === 'MTH' ? 'Mathematics' : subjPrefix === 'CS' ? 'Computer Science' : subjPrefix === 'CHM' ? 'Chemistry' : 'Physics';
    const title = unitNum > 0 ? `${subjTitle} Class ${roman} — Unit ${unitNum} Practice (${questions.length} questions)` : `${subjTitle} Class ${roman} — Complete Bank (${questions.length} questions)`;
    return prisma.quiz.upsert({
      where: { id: `practice-${key}${revision}` },
      update: {},
      include: quizInclude,
      create: {
        id: `practice-${key}${revision}`,
        code: `PRACTICE-${key}${revision}`,
        teacherId: owner.id,
        title,
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        durationMin: questions.length <= 15 ? 20 : 55,
        totalMarks: questions.reduce((sum, q) => sum + q.marks, 0),
        questions: { create: questions },
        settings: { create: { maxAttempts: 100, allowRetries: true, showCorrectAnswers: true, immediateFeedback: true, tabMonitoringEnabled: false } },
      },
    });
  }

  const subset = /^((?:PHY|CS|CHM|MTH)-(?:IX|X|XI|XII)(?:-20\d{2})?-P1)-SET-([0-9-]+)$/.exec(key);
  const paperCode = subset?.[1] || practiceCodes[key] || key.replace(/^((?:PHY-X-(?:201[7-9]|202[1-46])|CS-XII?(?:-20\d{2})?|CHM-X-(?:201[7-9]|202[126])|BIO-XI-(?:201[7-9]|202[1-5])|BIO-XII?-2026|BIO-(?:IX|X)-(?:MODEL-)?20\d{2}|(?:MTH|CHM)-XII?-(?:MODEL-)?(?:19|20)\d{2})-P1)-MCQS-\d+$/, '$1');
  const biologyModel = hsscBiologyModelQuizPaper(paperCode);
  const workshop = paperCode === physicsIxWorkshop.quizCode
    ? { title: 'Class IX Physics · ' + physicsIxWorkshop.title, questions: physicsIxWorkshopQuestions, durationMinutes: 55 }
    : undefined;
  const englishPractice = englishQuizPaper(paperCode);
  const paper = workshop ?? englishPractice ?? biologyModel ?? getFallbackPaper(paperCode);
  const registeredMcqs = paper && paper.questions.length > 0 && paper.questions.every(q => q.questionType === 'MULTIPLE_CHOICE') && getAllStandardPapers().some(p => p.paperCode === paperCode && /-P1$/.test(p.paperCode));
  if (!allowedPractice.has(paperCode) && !registeredMcqs && !biologyModel && !workshop && !englishPractice) throw new ApiError(404, 'QUIZ_NOT_FOUND', 'Assessment not found.');
  if (!paper) throw new ApiError(404, 'QUIZ_NOT_FOUND', 'Practice paper not found.');
  const seniorScannedPaper = /^(?:MTH|CHM)-XII?-(?:MODEL-)?(?:19|20)\d{2}-P1$/.test(paperCode);
  let source = gradablePracticeQuestions(paperCode, paper.questions);
  if (seniorScannedPaper && !source.length) throw new ApiError(404, 'QUIZ_NOT_FOUND', 'Answer verification is pending for this paper.');
  if (subset) {
    const numbers = new Set(subset[2].split('-').map(Number));
    const questionLimit = Math.max(50, paper.questions.length);
    if (numbers.size > questionLimit || [...numbers].some(n => !Number.isInteger(n) || n < 1 || n > questionLimit)) throw new ApiError(400, 'INVALID_PRACTICE', 'Invalid practice selection.');
    source = source.filter(q => numbers.has(Number(q.questionNumber)));
    if (source.length !== numbers.size) throw new ApiError(404, 'QUIZ_NOT_FOUND', 'Some selected practice questions are unavailable.');
  }
  if (key.includes('KINEMATICS') || key.includes('WAVES')) source = source.slice(0, 15);
  const questions = uniqueQuestions(source).map((q, i) => {
    const content = { ...sourcePracticeQuestion(q), ...((workshop || englishPractice) && { provenance: 'IMPORTED' as const }) };
    return { orderIndex: i + 1, marks: content.marks, questionData: content };
  });
  // A suspended, passwordless content owner can never authenticate.
  const owner = await prisma.user.upsert({ where: { email: 'practice-content@system.invalid' }, update: {}, create: { email: 'practice-content@system.invalid', name: 'Practice Library', role: 'TEACHER', status: 'SUSPENDED' } });
  const hasPaperTiming = /^(?:PHY-X-(?:201[7-9]|202[1-46])|(?:PHY|BIO|CS)-IX-2026|(?:BIO|CS)-X-2026|MTH-(?:(?:IX|X)-2026|X)|BIO-(?:IX|X)-(?:MODEL-)?20\d{2})-P1$/.test(paperCode) || /^CHM-(?:IX(?:-2026)?|X(?:-(?:201[7-9]|202[126]))?)-P1$/.test(paperCode) || /^(?:(?:PHY|CS)-XII?(?:-(?:201[7-9]|202[1-5]))?|BIO-XI-(?:201[7-9]|202[1-5])|BIO-XII?-2026)-P1$/.test(paperCode);
  const academic = paperCode.startsWith('MTH-') || hasPaperTiming ? await prisma.pastPaper.findFirst({ where: { paperCode }, select: { classId: true, subjectId: true } }) : null;
  // Revised content starts a fresh quiz so existing attempts keep their frozen questions.
  const revision = workshop || englishPractice || biologyModel || questions.length !== source.length || paperCode.startsWith('MTH-') || hasPaperTiming || seniorScannedPaper || /^CS-(IX|X)(-\d{4})?-P1$/.test(paperCode)
    ? '-' + createHash('sha256').update(JSON.stringify(questions)).digest('hex').slice(0, 16)
    : '';
  const isSubsetSelection = Boolean(subset) || key.includes('KINEMATICS') || key.includes('WAVES');
  const durationMin = officialPaperDurationMin(paperCode, paper, questions.length, {
    isSubset: isSubsetSelection,
    defaultOfficialFallback: hasPaperTiming || seniorScannedPaper || biologyModel || workshop ? 90 : undefined,
  });
  return prisma.quiz.upsert({ where: { id: `practice-${key}${revision}` }, update: { ...(academic || {}), durationMin }, include: quizInclude,
    create: { id: `practice-${key}${revision}`, code: `PRACTICE-${key}${revision}`, teacherId: owner.id, ...(academic || {}), title: subset ? paper.title + ' — Selected practice (' + questions.length + ' questions)' : paper.title, status: 'PUBLISHED', visibility: 'PUBLIC', durationMin,
      totalMarks: questions.reduce((sum, q) => sum + q.marks, 0), questions: { create: questions }, settings: { create: { maxAttempts: 100, allowRetries: true, showCorrectAnswers: true, immediateFeedback: true, tabMonitoringEnabled: false } } } });
}

export async function assertQuizAccess(quiz: LoadedQuiz, user: AuthUser | null, taking = false, db: Prisma.TransactionClient = prisma) {
  if (quiz.id.startsWith('practice-chapter-') || quiz.id.startsWith('practice-biology-')) {
    const content = quiz.questions.map(q => q.questionData as Record<string, Prisma.JsonValue>);
    const ids = content.map(q => q.sourceQuestionId).filter((id): id is string => typeof id === 'string');
    const bundled = content.filter(q => !q.sourceQuestionId);
    const versions = [...new Set(bundled.map(q => q.syllabusVersionId))];
    const [sources, currentVersions] = await Promise.all([
      ids.length ? db.pastPaperQuestion.findMany({
        where: { id: { in: ids }, verified: true, syllabusVersion: { isLatest: true },
          pastPaper: chapterPaperWhere },
        select: { pastPaper: { select: { id: true, sourceDocumentId: true, sourceHash: true, verificationStatus: true,
          sourceDocument: { select: { catalogMetadata: true, totalPages: true, _count: { select: { artifacts: true } } } } } } },
      }) : [],
      versions.length && versions.every((id): id is string => typeof id === 'string')
        ? db.syllabusVersion.findMany({ where: { id: { in: versions }, isLatest: true }, select: { id: true } })
        : [],
    ]);
    if ((bundled.length && !quiz.id.startsWith('practice-chapter-')) || currentVersions.length !== versions.length
      || sources.length !== ids.length || sources.some(q => {
        const doc = q.pastPaper.sourceDocument;
        return !chapterPaperIsPublished(q.pastPaper) || Boolean(doc && doc.totalPages !== doc._count.artifacts);
      })) throw new ApiError(404, 'CHAPTER_SOURCE_CHANGED', 'The chapter source or syllabus changed. Start a fresh chapter practice.');
  }
  if(quiz.sourceDocumentId){
    const source=await db.knowledgeDocument.findFirst({where:{...publicMaterialWhere,id:quiz.sourceDocumentId},select:{catalogMetadata:true,totalPages:true,_count:{select:{artifacts:true}}}});
    if(!source||source.totalPages!==source._count.artifacts||(source.catalogMetadata as Record<string,unknown>|null)?.compiledPaperId!==quiz.id)throw new ApiError(404,'SOURCE_WITHDRAWN','This source assessment was revised or is awaiting review. Start its current version.');
    const current=await db.pastPaperQuestion.count({where:{pastPaperId:quiz.id,verified:true,syllabusVersion:{isLatest:true,OR:[{sourceDocumentId:null},{sourceDocument:publicMaterialWhere}]}}});
    if(current!==quiz.questions.length)throw new ApiError(404,'CURRICULUM_CHANGED','This paper is being verified against the current syllabus.');
  }
  const owner = user && (user.role === 'ADMIN' || quiz.teacherId === user.id);
  if (owner && !taking) return;
  if (quiz.status !== 'PUBLISHED') throw new ApiError(404, 'QUIZ_NOT_FOUND', 'Assessment is not published.');
  if (quiz.visibility === 'PRIVATE' && !owner) {
    if (!user || !await db.quizAssignment.findFirst({ where: { quizId: quiz.id, classroom: { status: 'ACTIVE', memberships: { some: { studentId: user.id, status: 'ENROLLED' } } } } })) throw new ApiError(403, 'FORBIDDEN', 'This assessment is restricted to its assigned classroom.');
  }
  const now = new Date();
  if (taking && ((quiz.scheduleStart && quiz.scheduleStart > now) || (quiz.scheduleEnd && quiz.scheduleEnd <= now))) throw new ApiError(403, 'OUTSIDE_SCHEDULE', 'This assessment is outside its scheduled availability.');
}

async function freezeReviewedQuiz(quiz:LoadedQuiz,db:Prisma.TransactionClient) {
  const legacyAnnual=!quiz.sourceDocumentId && (/^practice-PHY-IX-2025-P1(?:$|-SET-[0-9-]+$)/.test(quiz.id)||quiz.code==='PHY-IX-2025-P1');
  if(!legacyAnnual)return freeze(quiz, true);
  const decisions=await publishedAnswerDecisions(db);
  if(!decisions.some(item=>item.status==='APPROVE_CORRECTION'))return freeze(quiz, true);
  return freeze({...quiz,questions:quiz.questions.map(q=>{
    const content=normalizeQuestion(q.questionData), options=Object.fromEntries(content.options.map(option=>[option.id,option.text]));
    const item=legacyAnswerCases.find(candidate=>candidate.stem.replace(/\s+/g,' ').trim()===content.stemText.replace(/\s+/g,' ').trim());
    const approved=item?applyAnswerDecision({},item.number,content.stemText,options,decisions):{};
    return approved.correct_answer?{...q,questionData:{...content,explanation:approved.explanation,options:content.options.map(option=>({...option,isCorrect:option.id===approved.correct_answer,feedback:''}))}}:q;
  })}, true);
}
function freeze(quiz: LoadedQuiz, distinct = false): FrozenQuestion[] {
  const shuffle = <T,>(items: T[]) => { for (let i = items.length - 1; i > 0; i--) { const j = randomInt(i + 1); [items[i], items[j]] = [items[j], items[i]]; } return items; };
  const prepared = quiz.questions.map(q => ({ id: q.id, orderIndex: q.orderIndex, marks: q.marks, content: normalizeQuestion(q.questionData) }));
  const questions = distinct ? groupDuplicateQuestions(prepared, q => q.content).map(([first]) => first) : prepared;
  if (quiz.settings?.randomizeOptions) for (const question of questions) question.content.options = shuffle([...question.content.options]);
  if (quiz.settings?.randomizeQuestions) shuffle(questions);
  return questions.map((q, i) => ({ ...q, orderIndex: i + 1 }));
}

export async function startAttempt(identifier: string, user: AuthUser, preferences: { practiceDurationMin?: number; practiceUntimed?: boolean; forceNewAttempt?: boolean } = {}) {
  const quiz = await resolveQuiz(identifier);
  await assertQuizAccess(quiz, user, true);
  return lockedTransaction(async tx => {
    // Starts for one student serialize; different students share the quiz lock.
    // Quiz editors take FOR UPDATE, so snapshots and frozen-content checks agree.
    const studentLock = JSON.stringify([quiz.id, user.id]);
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${studentLock}, 0))::text`;
    await tx.$queryRaw`SELECT "id" FROM "Quiz" WHERE "id" = ${quiz.id} FOR SHARE`;
    const current = await tx.quiz.findUniqueOrThrow({ where: { id: quiz.id }, include: quizInclude });
    const active = await tx.quizAttempt.findFirst({ where: { quizId: quiz.id, studentId: user.id, status: 'IN_PROGRESS' }, orderBy: { startedAt: 'desc' }, include: { answers: true } });
    if (active) {
      if (preferences.forceNewAttempt) {
        await gradeAttemptInTransaction(tx, quiz.id, user, active.id);
      } else {
        return attemptResponse(active, current);
      }
    }
    await assertQuizAccess(current, user, true, tx);
    if (current.status !== 'PUBLISHED') throw new ApiError(403, 'NOT_PUBLISHED', 'Assessment is not published.');
    const count = await tx.quizAttempt.count({ where: { quizId: current.id, studentId: user.id } });
    if (count >= (current.settings?.allowRetries || current.id.startsWith('practice-') ? current.settings?.maxAttempts ?? 1 : 1)) throw new ApiError(403, 'ATTEMPT_LIMIT', 'Maximum number of attempts reached.');
    const practice = current.id.startsWith('practice-');
    const now = new Date(), duration = practice && preferences.practiceUntimed ? 1440 : practice && preferences.practiceDurationMin ? preferences.practiceDurationMin : current.durationMin ?? 45;
    const assigned = current.visibility === 'PRIVATE' && current.teacherId !== user.id && user.role !== 'ADMIN' ? await tx.quizAssignment.findMany({ where: { quizId: current.id, classroom: { status: 'ACTIVE', memberships: { some: { studentId: user.id, status: 'ENROLLED' } } } } }) : [];
    const assignmentDeadline = assigned.length ? Math.max(...assigned.map(a => a.deadline?.getTime() ?? Infinity)) : Infinity;
    if (assignmentDeadline <= now.getTime()) throw new ApiError(403, 'ASSIGNMENT_CLOSED', 'The assignment deadline has passed.');
    const deadline = new Date(Math.min(now.getTime() + duration * 60000, current.scheduleEnd?.getTime() ?? Infinity, assignmentDeadline));
    const attempt = await tx.quizAttempt.create({ data: { quizId: quiz.id, studentId: user.id, attemptNumber: count + 1, startedAt: now, deadline, questionSnapshot: await freezeReviewedQuiz(current,tx) }, include: { answers: true } });
    await tx.durableJob.create({ data: { ownerId: user.id, kind: 'EXAM_FINALIZE', availableAt: deadline, payload: { quizId: quiz.id, attemptId: attempt.id } } });
    await tx.assessmentEvent.create({ data: { attemptId: attempt.id, eventType: 'ATTEMPT_STARTED' } });
    return attemptResponse(attempt, current);
  });
}

export async function recoverAttempt(identifier: string, user: AuthUser) {
  const quiz = await resolveQuiz(identifier);
  const attempt = await prisma.quizAttempt.findFirst({ where: { quizId: quiz.id, studentId: user.id, status: 'IN_PROGRESS' }, orderBy: { startedAt: 'desc' }, include: { answers: true } });
  return attempt ? { hasActiveAttempt: true, attempt: attemptResponse(attempt, quiz) } : { hasActiveAttempt: false };
}

type AttemptWithAnswers = Prisma.QuizAttemptGetPayload<{ include: { answers: true } }>;
function attemptResponse(attempt: AttemptWithAnswers, quiz: LoadedQuiz) {
  const serverNow = Date.now();
  const includeReveal = shouldIncludeQuestionReveal(quiz);
  const questions = getParsedSnapshot(attempt.id, attempt.questionSnapshot, quiz);
  return { tabSwitchCount: attempt.tabSwitchCount, id: attempt.id, studentId: attempt.studentId, quizId: quiz.id, quizTitle: quiz.title, startedAt: attempt.startedAt, deadline: attempt.deadline, serverNow,
    remainingSeconds: Math.max(0, Math.floor((attempt.deadline.getTime() - serverNow) / 1000)), status: attempt.status,
    settings: { tabMonitoringEnabled: quiz.settings?.tabMonitoringEnabled ?? false },
    answers: Object.fromEntries(attempt.answers.map(a => [a.questionId, { payload: a.answerPayload, version: a.version }])),
    questions: questions.map(q => studentQuestion(q, { includeReveal })) };
}

export async function saveAnswer(identifier: string, user: AuthUser, input: z.infer<typeof saveAnswerSchema>) {
  return lockedTransaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "QuizAttempt" WHERE "id" = ${input.attemptId} FOR UPDATE`;
    const attempt = await tx.quizAttempt.findUnique({ where: { id: input.attemptId } });
    if (!attempt || attempt.studentId !== user.id || attempt.quizId !== identifier) throw new ApiError(403, 'FORBIDDEN', 'Attempt not found or unauthorized.');
    if (attempt.status !== 'IN_PROGRESS' || attempt.deadline < new Date()) throw new ApiError(409, 'ATTEMPT_CLOSED', 'The assessment has ended. Submit the saved answers.');
    const questions = getParsedSnapshot(attempt.id, attempt.questionSnapshot);
    const question = questions.find(q => q.id === input.questionId);
    if (!question) throw new ApiError(400, 'INVALID_QUESTION', 'Question does not belong to this attempt.');
    const options = new Set(question.content.options.map(o => o.id));
    if ((input.answerPayload.selectedOptionId && !options.has(input.answerPayload.selectedOptionId)) || input.answerPayload.selectedOptionIds?.some(id => !options.has(id))) throw new ApiError(400, 'INVALID_OPTION', 'Unknown answer option.');
    if (input.answerPayload.matchedPairs?.some(p => !question.content.matchingPairs.some(e => e.left === p.left) || !question.content.matchingPairs.some(e => e.right === p.right))) throw new ApiError(400, 'INVALID_MATCH', 'Unknown matching item.');
    const where = { attemptId_questionId: { attemptId: attempt.id, questionId: question.id } };
    const previous = await tx.quizAnswer.findUnique({ where });
    if ((previous?.version ?? 0) !== input.version) {
      // A lost acknowledgement can be replayed without replacing a newer answer.
      if (previous && JSON.stringify(previous.answerPayload) === JSON.stringify(input.answerPayload)) return { version: previous.version, savedAt: previous.updatedAt };
      throw new ApiError(409, 'ANSWER_CONFLICT', 'This answer changed in another tab. Reload to recover the latest saved version.');
    }
    const answer = await tx.quizAnswer.upsert({ where, create: { attemptId: attempt.id, questionId: question.id, answerPayload: input.answerPayload, version: 1 }, update: { answerPayload: input.answerPayload, version: { increment: 1 } } });
    return { version: answer.version, savedAt: answer.updatedAt };
  });
}

// Receipt and job commit atomically before the browser is acknowledged.
export async function acceptSubmission(identifier: string, user: AuthUser, attemptId: string) {
  return lockedTransaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "QuizAttempt" WHERE "id" = ${attemptId} FOR UPDATE`;
    const attempt = await tx.quizAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt || attempt.studentId !== user.id || attempt.quizId !== identifier) throw new ApiError(403, 'FORBIDDEN', 'Attempt not found or unauthorized.');
    if (attempt.status !== 'IN_PROGRESS') return { attemptId, status: attempt.status, submittedAt: attempt.submittedAt, alreadySubmitted: true };
    const submittedAt = new Date();
    await tx.quizAttempt.update({ where: { id: attemptId }, data: { status: 'SUBMITTED', submittedAt } });
    await tx.durableJob.create({ data: { id: 'grade-' + attemptId, ownerId: user.id, kind: 'EXAM_GRADE', payload: { quizId: identifier, attemptId } } });
    await tx.assessmentEvent.create({ data: { attemptId, eventType: 'SUBMITTED', metadata: { expired: attempt.deadline <= submittedAt, queued: true } } });
    return { attemptId, status: 'SUBMITTED' as const, submittedAt, alreadySubmitted: false };
  });
}

export async function submitFromBrowser(identifier: string, user: AuthUser, attemptId: string) {
  return process.env.ASSESSMENT_SUBMISSION_MODE === 'queued' ? acceptSubmission(identifier, user, attemptId) : submitAttempt(identifier, user, attemptId);
}

export async function submitAttempt(identifier: string, user: AuthUser, attemptId: string) {
  return lockedTransaction(tx => gradeAttemptInTransaction(tx, identifier, user, attemptId));
}

// Share the caller's transaction so a rejected restart also rolls back grading.
async function gradeAttemptInTransaction(tx: Prisma.TransactionClient, identifier: string, user: AuthUser, attemptId: string) {
  await tx.$queryRaw`SELECT "id" FROM "QuizAttempt" WHERE "id" = ${attemptId} FOR UPDATE`;
  const attempt = await tx.quizAttempt.findUnique({ where: { id: attemptId }, include: { answers: true } });
  if (!attempt || attempt.studentId !== user.id || attempt.quizId !== identifier) throw new ApiError(403, 'FORBIDDEN', 'Attempt not found or unauthorized.');
  if (!['IN_PROGRESS','SUBMITTED'].includes(attempt.status)) return { attemptId: attempt.id, status: attempt.status, submittedAt: attempt.submittedAt, alreadySubmitted: true };
  const quiz = await tx.quiz.findUniqueOrThrow({ where: { id: attempt.quizId }, select: { settings: true } });
  const questions = snapshotSchema.parse(attempt.questionSnapshot), byId = new Map(attempt.answers.map(a => [a.questionId, a.answerPayload]));
  let total = 0, pending = false;
  const grades = questions.map(q => {
    const payload = byId.get(q.id) ?? {}, answered = hasAnswer(q, payload);
    let score = gradeAnswer(q, payload);
    if (quiz.settings?.manualGradingRequired && answered) score = null;
    if (score === 0 && quiz.settings?.negativeMarking && answered) score = -quiz.settings.negativeMarkValue;
    if (score === null) pending = true; else total += score;
    return { questionId: q.id, score, auto: score !== null };
  });
  await tx.quizAnswer.createMany({ data: questions.filter(q => !byId.has(q.id)).map(q => ({ attemptId, questionId: q.id, answerPayload: {} })), skipDuplicates: true });
  await tx.$executeRaw`UPDATE "QuizAnswer" a SET "score" = g.score, "isAutoGraded" = g.auto FROM jsonb_to_recordset(${JSON.stringify(grades)}::jsonb) AS g("questionId" text, score double precision, auto boolean) WHERE a."attemptId" = ${attemptId} AND a."questionId" = g."questionId"`;
  const status = pending ? 'GRADING_PENDING' : 'GRADED';
  const finalized = await tx.quizAttempt.update({ where: { id: attemptId }, data: { status, autoScore: total, totalScore: total, submittedAt: attempt.submittedAt ?? new Date() } });
  if (attempt.status === 'IN_PROGRESS') await tx.assessmentEvent.create({ data: { attemptId, eventType: 'SUBMITTED', metadata: { expired: attempt.deadline < new Date(), autoScore: total } } });
  return { attemptId, status, submittedAt: finalized.submittedAt };
}

export function resultsReleased(settings: QuizSetting | null, submitted: boolean, now = new Date()) {
  if (!submitted) return false;
  if (settings?.resultVisibility === 'MANUAL_RELEASE') return false;
  if (settings?.resultVisibility === 'SCHEDULED') return Boolean(settings.resultReleaseDate && settings.resultReleaseDate <= now);
  return true;
}

export async function getResults(identifier: string, user: AuthUser, attemptId?: string) {
  const quiz = await resolveQuiz(identifier);
  const attempt = await prisma.quizAttempt.findFirst({ where: { quizId: quiz.id, ...(attemptId ? { id: attemptId } : { studentId: user.id }) }, orderBy: { startedAt: 'desc' }, include: { answers: { include: { gradeRecords: true } }, student: { select: { name: true } } } });
  if (!attempt) throw new ApiError(404, 'NOT_FOUND', 'Attempt not found.');
  const educator = user.role === 'ADMIN' || (user.role === 'TEACHER' && quiz.teacherId === user.id);
  if (attempt.studentId !== user.id && !educator) throw new ApiError(403, 'FORBIDDEN', 'You cannot view this attempt.');
  if (!educator && !resultsReleased(quiz.settings, attempt.status !== 'IN_PROGRESS')) throw new ApiError(403, 'RESULTS_PENDING', 'Results have not been released.');
  const processing = attempt.status === 'SUBMITTED';
  const showKey = !processing && (educator || (quiz.settings?.showCorrectAnswers ?? false)), questions = snapshotSchema.parse(attempt.questionSnapshot);
  const maximum = questions.reduce((sum, q) => sum + q.marks, 0), score = attempt.totalScore ?? 0;
  const answers = new Map(attempt.answers.map(a => [a.questionId, a]));
  const attemptCount = attempt.studentId === user.id ? await prisma.quizAttempt.count({ where: { quizId: quiz.id, studentId: user.id } }) : 0;
  const canRetake = !educator && quiz.status === 'PUBLISHED' && (!quiz.scheduleEnd || quiz.scheduleEnd > new Date()) && attemptCount < (quiz.settings?.allowRetries || quiz.id.startsWith('practice-') ? quiz.settings?.maxAttempts ?? 1 : 1);
  return { attemptId: attempt.id, quizTitle: quiz.title, studentName: attempt.student.name, status: attempt.status, score, maxMarks: maximum,
    percentage: maximum ? Math.round(score / maximum * 100) : 0, submittedAt: attempt.submittedAt, startedAt: attempt.startedAt, tabSwitchCount: attempt.tabSwitchCount,
    processing, timeSpentSec: Math.round(((attempt.submittedAt?.getTime() ?? Date.now()) - attempt.startedAt.getTime()) / 1000), canViewCorrectAnswers: showKey, educatorView: Boolean(educator), canRetake: canRetake && !processing, canGrade: Boolean(educator && !['IN_PROGRESS','SUBMITTED'].includes(attempt.status)),
    questions: questions.map(q => { const a = answers.get(q.id); return { ...studentQuestion(q), questionId: q.id, quizAnswerId: educator ? a?.id : undefined, teacherComment: a?.teacherComment, gradeRecords: a?.gradeRecords.map(g => ({ awardedMarks: g.awardedMarks, feedback: g.feedback, createdAt: g.createdAt })), studentAnswer: a?.answerPayload, scoreAwarded: a?.score, isAutoGraded: a?.isAutoGraded,
      ...(showKey ? { options: q.content.options, correctAnswerText: q.content.correctAnswerText, explanation: q.content.explanation, answerFeedback: answerFeedback(q,a?.answerPayload,a?.score), matchingPairs: q.content.matchingPairs, rubric: q.content.rubric } : {}) }; }) };
}
