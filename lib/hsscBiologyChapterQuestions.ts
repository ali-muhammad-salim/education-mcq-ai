import type { ChapterUnitData } from '@/components/ChapterTheoryPracticeClient';
import type { HsscMcqsData, HsscPaperView } from '@/lib/hsscMcqsData';
import { hsscBiologyMcqMetadata, hsscBiologyModelPapers } from '@/lib/hsscBiologyModelPapers';
import { hsscBiologySyllabus } from '@/lib/hsscBiologySyllabus';
import { biologyStudyResourceQuiz, hsscBiologyStudyResources } from '@/lib/hsscBiologyStudyResources';
import { biologyXiAnnualArchives, biologyXiAnnualChapter, biologyXiAnnualYears } from '@/lib/hsscXiAnnualBiology';
import { presentPaperQuestion } from '@/lib/paperPresentation';
import { hsscBiology2026Papers } from '@/lib/hsscBiology2026';

// Match each printed question to the current chapter it assesses. Paper II
// alternatives are indexed independently because they assess different chapters.
const chapters = {
  11: {
    mcqs: [1,1,20,1,1,1,3,3,3,3,3,3,2,2,2,4,4,4,4,5,5,6,6,6,7,7,7,8,8,9,9,10,10,10,10,10,10,13,13,13,13,13,13,13,11,11,12,12,14,14],
    crqs: [2,5,8,9,11,12,14],
    erqs: [[3,1],[10,13]],
  },
  12: {
    mcqs: [15,15,15,15,15,15,20,20,20,20,20,20,20,16,16,16,16,16,16,17,17,17,17,17,17,17,22,22,22,22,22,22,18,18,19,19,21,21,21,23,23,24,24,25,25,25,26,26,27,27],
    crqs: [16,18,19,21,23,24,25,26],
    erqs: [[15,20],[17,22]],
  },
};

// Printed variants of the same task. Diagram labels, data and the answer meaning
// were checked before grouping, since similar stems can use different figures.
const reviewedBiologyRepeats = new Map([
  ['biology-XI-1', 'BIO-XI-2023-P1-q3'],
  ['biology-XI-2', 'BIO-XI-2018-P1-q3'],
  ['biology-XI-5', 'BIO-XI-2019-P1-q4'],
  ['BIO-XI-2025-P1-q7', 'BIO-XI-2019-P1-q5'],
  ['biology-XI-15', 'BIO-XI-2017-P1-q5'],
  ['BIO-XI-2026-P1-q14', 'BIO-XI-2021-P1-q4'],
  ['BIO-XI-2023-P1-q8', 'BIO-XI-2019-P1-q6'],
  ['biology-XI-10', 'BIO-XI-2018-P1-q6'],
  ['biology-XI-12', 'BIO-XI-2018-P1-q7'],
  ['biology-XI-19', 'BIO-XI-2019-P1-q12', 'BIO-XI-2017-P1-q8'],
  ['BIO-XI-2025-P1-q21', 'BIO-XI-2018-P1-q9'],
  ['biology-XI-20', 'BIO-XI-2018-P1-q10'],
  ['biology-XI-21', 'BIO-XI-2017-P1-q10'],
  ['BIO-XI-2026-P1-q22', 'BIO-XI-2018-P1-q14'],
  ['biology-XI-25', 'BIO-XI-2018-P1-q16'],
  ['biology-XI-27', 'BIO-XI-2017-P1-q17'],
  ['BIO-XI-2025-P1-q27', 'BIO-XI-2022-P1-q17'],
  ['biology-XI-28', 'BIO-XI-2018-P1-q18'],
  ['BIO-XI-2026-P1-q28', 'BIO-XI-2023-P1-q31', 'BIO-XI-2019-P1-q17'],
  ['BIO-XI-2024-P1-q34', 'BIO-XI-2017-P1-q18'],
  ['BIO-XI-2023-P1-q30', 'BIO-XI-2019-P1-q18'],
  ['BIO-XI-2022-P1-q26', 'BIO-XI-2017-P1-q19'],
  ['BIO-XI-2025-P1-q16', 'BIO-XI-2019-P1-q21'],
  ['BIO-XI-2025-P1-q17', 'BIO-XI-2019-P1-q22'],
  ['BIO-XI-2025-P1-q43', 'BIO-XI-2019-P1-q29'],
  ['BIO-XI-2024-P1-q16', 'BIO-XI-2019-P1-q20'],
  ['BIO-XI-2021-P1-q40', 'BIO-XI-2017-P1-q25'],
  ['BIO-XI-2025-P1-q39', 'BIO-XI-2024-P1-q40'],
  ['BIO-XI-2021-P1-q7', 'BIO-XI-2018-P1-q19'],
  ['biology-XI-33', 'BIO-XI-2018-P1-q20'],
  ['biology-XI-34', 'BIO-XI-2018-P1-q21'],
  ['BIO-XI-2026-P1-q32', 'BIO-XI-2023-P1-q38', 'BIO-XI-2019-P1-q25'],
  ['biology-XI-45', 'BIO-XI-2018-P1-q23'],
  ['biology-XI-48', 'BIO-XI-2018-P1-q25'],
  ['BIO-XI-2022-P1-q41', 'BIO-XI-2019-P1-q31', 'BIO-XI-2017-P1-q24'],
  ['BIO-XI-2021-P1-q42', 'BIO-XI-2017-P1-q26'],
  ['biology-XI-38', 'BIO-XI-2023-P1-q47'],
  ['biology-XI-41', 'BIO-XI-2018-P1-q28'],
  ['biology-XI-42', 'BIO-XI-2018-P1-q30'],
  ['BIO-XI-2026-P1-q38', 'BIO-XI-2021-P1-q43'],
  ['biology-XI-44', 'BIO-XI-2019-P1-q33', 'BIO-XI-2017-P1-q29'],
].flatMap(group => group.map(id => [id, group[0]] as const)));

export function hsscBiologyQuestionChapter(grade: 11 | 12, part: number, question: number, alternative?: number) {
  const mapping = chapters[grade];
  if (part === 1) return mapping.mcqs[question - 1];
  if (alternative === undefined) return mapping.crqs[question - 1];
  return mapping.erqs[question - mapping.crqs.length - 1]?.[alternative];
}

export function hsscBiologyChapterMcqs(board: string, grade: number, subject: string, baseUrl: string): HsscMcqsData | null {
  const syllabus = hsscBiologySyllabus(board, grade, subject);
  if (!syllabus || (grade !== 11 && grade !== 12)) return null;
  const papers: HsscPaperView[] = ([grade, grade === 11 ? 12 : 11] as const).flatMap(sourceGrade =>
    hsscBiologyModelPapers(board, sourceGrade, subject).filter(paper => sourceGrade === grade || paper.part === 1).map((paper): HsscPaperView => ({
    code: `BIO-${paper.roman}-MODEL-${paper.year}-P${paper.part}`,
    title: `${paper.year} Model ${paper.label}`,
    session: 'Model', year: null, paper: paper.part === 1 ? 'I' : 'II', href: paper.href,
    chapterOnly: sourceGrade !== grade,
    questions: paper.questions.flatMap(question => {
      if (!('choices' in question)) return [];
      if (sourceGrade !== grade && !syllabus.units.some(unit => unit.unitNumber === hsscBiologyQuestionChapter(sourceGrade, 1, question.number))) return [];
      // Carry the reviewed key and distractor feedback so chapter practice and quizzes can score.
      const metadata = hsscBiologyMcqMetadata(paper.roman, question);
      return [{
        id: `biology-${paper.roman}-${question.number}`,
        questionNumber: String(question.number), questionText: metadata.quiz_stem ?? question.stem,
        questionType: 'MULTIPLE_CHOICE', marks: question.marks, diagramBased: question.figures.length > 0,
        sourceRegion: metadata,
      }];
    }),
    })).filter(paper => !paper.chapterOnly || paper.questions.length > 0));
  for (const paper of hsscBiology2026Papers.filter(item => item.paperCode.endsWith('-P1'))) {
    const chapterOnly = paper.academicClass.level !== grade;
    const questions = paper.questions
      .filter(question => !chapterOnly || question.sourceRegion.mapping_scope?.grade === grade)
      .map(question => ({ ...presentPaperQuestion(question), marks: question.marks }));
    if (!questions.length) continue;
    papers.push({
      code: paper.paperCode, title: '2026 Annual Paper I', session: '2026', year: 2026, paper: 'I',
      href: `/past-papers/${paper.paperCode}`, chapterOnly, questions,
    });
  }
  for (const { year, papers: [first] } of biologyXiAnnualArchives) {
    papers.push({
      code: first.paperCode, title: `${year} Annual Paper I`, session: String(year), year, paper: 'I',
      href: `/past-papers/${first.paperCode}`, chapterOnly: grade === 12,
      questions: first.questions
        .filter(question => grade === 11 || biologyXiAnnualChapter(year, question.questionNumber)?.grade === grade)
        .map(question => ({ ...presentPaperQuestion(question), marks: question.marks })),
    });
  }
  if (grade === 11) for (const resource of hsscBiologyStudyResources) {
    papers.push({
      code: resource.slug, title: resource.title, session: 'Study resource', year: null, paper: 'I',
      href: resource.href, chapterOnly: true, studyResource: true,
      questions: biologyStudyResourceQuiz(resource),
    });
  }
  for (const paper of papers) {
    paper.questions = paper.questions.map(question => {
      // 2026 questions use lowercase canonical ids while older archives use
      // uppercase, so normalise the paper code before looking up reviewed repeats.
      const match = /^(.*)-q(.+)$/i.exec(question.id);
      const duplicateKey = reviewedBiologyRepeats.get(question.id)
        ?? reviewedBiologyRepeats.get(match ? `${match[1].toUpperCase()}-q${match[2]}` : question.id.toUpperCase());
      return duplicateKey ? {
        ...question,
        sourceRegion: { ...question.sourceRegion, current_syllabus_reviewed: true, reviewed_duplicate_key: duplicateKey },
      } : question;
    });
  }
  return {
    papers,
    totalQuestions: papers.filter(paper => !paper.chapterOnly || paper.studyResource).reduce((count, paper) => count + paper.questions.length, 0),
    units: syllabus.units.map(unit => ({
      unitNumber: unit.unitNumber, name: unit.name, topics: unit.subtopics.map(topic => topic.name),
      href: `${baseUrl}/mcqs/chapter-wise/${unit.unitNumber}`,
      groups: papers.map(paper => ({ paperCode: paper.code, questionIds: paper.questions
        .filter(question => (paper.year === 2026
          ? question.sourceRegion.single_answer_review_required ? undefined : Number(question.topics?.[0]?.topic.topicNumber)
          : paper.studyResource ? Number(String(question.sourceRegion.current_slo).split('.')[0]) : paper.year === null
          ? hsscBiologyQuestionChapter(paper.code.startsWith('BIO-XII-') ? 12 : 11, 1, Number(question.questionNumber))
          : biologyXiAnnualChapter(biologyXiAnnualYears.find(year => year === paper.year), question.questionNumber)?.unitNumber) === unit.unitNumber).map(question => question.id) })),
    })),
  };
}

export function hsscBiologyChapterTheory(board: string, grade: number, subject: string): ChapterUnitData[] | null {
  const syllabus = hsscBiologySyllabus(board, grade, subject);
  if (!syllabus || (grade !== 11 && grade !== 12)) return null;
  const paper = hsscBiologyModelPapers(board, grade, subject).find(item => item.part === 2)!;
  const units: ChapterUnitData[] = syllabus.units.map(unit => ({
    unitNumber: unit.unitNumber, name: unit.name,
    subtopics: unit.subtopics.map(topic => topic.name), sloCount: unit.subtopics.reduce((total, topic) => total + topic.slos.length, 0),
    definitions: [], crqs: [], erqs: [], numericals: [],
  }));
  const byNumber = new Map(units.map(unit => [unit.unitNumber, unit]));
  for (const question of paper.questions) {
    const item = (number: string, text: string) => ({
      id: `biology-${paper.roman}-written-${number}`, questionNumber: `Q.${number}`,
      sourceTitle: `${paper.year} Model Paper II`, sourceHref: `${paper.href}#question-${number}`,
      examYear: paper.year, marks: question.marks, questionText: text, modelAnswer: '',
    });
    if ('alternatives' in question && question.alternatives) {
      question.alternatives.forEach((text, index) => {
        const unit = hsscBiologyQuestionChapter(grade, 2, question.number, index);
        byNumber.get(unit)!.erqs.push({ ...item(`${question.number}${index === 0 ? 'a' : 'b'}`, text),
          choiceInstruction: `${index === 0 ? 'Either' : 'Or'} · Attempt one alternative for Question ${question.number}` });
      });
    } else if ('text' in question) {
      const unit = hsscBiologyQuestionChapter(grade, 2, question.number);
      byNumber.get(unit)!.crqs.push(item(String(question.number), question.text));
    }
  }
  for (const paper of hsscBiology2026Papers) {
    const isMcqPaper = paper.paperCode.endsWith('-P1');
    const calculationNumbers = paper.academicClass.level === 11 ? ['1', '11', '40', '44'] : ['17', '18', '20', '28', '42'];
    for (const question of paper.questions) {
      const unit = byNumber.get(Number(question.topics?.[0]?.topic.topicNumber));
      if (!unit) continue;
      const metadata = question.sourceRegion;
      const sourceHref = `/past-papers/${paper.paperCode}?view=solved#question-${question.questionNumber}`;
      if (isMcqPaper) {
        if (calculationNumbers.includes(question.questionNumber)) unit.numericals.push({
          id: question.id,
          questionNumber: `Q.${question.questionNumber}`,
          sourceTitle: '2026 Annual Paper I',
          sourceHref, examYear: 2026, marks: question.marks,
          problem: question.questionText, options: metadata.choices,
          correctOption: metadata.correct_answer, solution: metadata.explanation ?? '',
        });
        continue;
      }
      const isExtended = question.questionType === 'EXTENDED_RESPONSE';
      unit[isExtended ? 'erqs' : 'crqs'].push({
        id: question.id, questionNumber: `Q.${question.questionNumber}`,
        sourceTitle: '2026 Annual Paper II', sourceHref,
        examYear: 2026, marks: question.marks, questionText: question.questionText,
        currentSlo: metadata.current_slo ?? undefined,
        currentSloDescription: metadata.current_mapping?.[0]?.description,
        currentTopic: unit.name, diagramUrl: metadata.diagramUrl,
        modelAnswer: metadata.model_answer ?? '',
        choiceInstruction: metadata.choice_instruction,
      });
    }
  }
  if (grade === 11) for (const { year, papers: [, second] } of biologyXiAnnualArchives) {
    if (!second) continue;
    for (const question of second.questions) {
      const unit = biologyXiAnnualChapter(year, question.questionNumber, true);
      if (!unit) continue;
      const isExtended = question.questionType === 'EXTENDED_RESPONSE';
      const item = {
        id: question.id, questionNumber: `Q.${question.questionNumber}`,
        sourceTitle: `${year} Annual Paper II`, sourceHref: `/past-papers/${second.paperCode}#question-${question.questionNumber}`,
        examYear: year, marks: question.marks, questionText: question.questionText,
        modelAnswer: question.sourceRegion.emarkingExamples?.map(note => note.solution || note.betterNotes).join('\n\n') ?? '',
        choiceInstruction: isExtended ? `${question.sourceRegion.choice_instruction} · Attempt one alternative for Question ${Number.parseInt(question.questionNumber, 10)}` : undefined,
      };
      byNumber.get(unit.unitNumber)?.[isExtended ? 'erqs' : 'crqs'].push(item);
    }
  }
  if (grade === 11) for (const resource of hsscBiologyStudyResources) {
    for (const question of resource.written) {
      const unit = byNumber.get(Number(question.slo.split('.')[0]));
      const item = {
        id: `${resource.slug}-${question.id}`, questionNumber: question.id,
        sourceTitle: question.year ? `${resource.title} · ${question.year}` : resource.title,
        sourceHref: `${resource.href}#question-${question.id}`,
        questionText: question.stem, currentSlo: question.slo, modelAnswer: question.answer,
        solutionOrigin: 'supplied_resource',
      };
      if (question.extended && question.year) {
        unit?.erqs.push({ ...item, examYear: question.year, marks: question.marks });
      } else {
        unit?.crqs.push({ ...item, marks: question.marks });
      }
    }
  }
  return units;
}
