import { additionalBiologyPapers } from '@/lib/biologyFallbackPapers';
import { reviewedBiologyPapers } from '@/lib/biologyPapers';
import { paperChoices } from '@/lib/paperPresentation';
import type { QuestionData } from '@/lib/paperDataService';
import { sscBiologySyllabus } from '@/lib/sscBiologySyllabus';

export const bundledSscBiologyChapterPapers = [...reviewedBiologyPapers, ...additionalBiologyPapers];

export function sscBiologyChapterMappings(question: QuestionData, grade: number, unit: number) {
  const source = question.sourceRegion;
  if (!source.current_syllabus_reviewed || source.in_syllabus === false || source.out_of_syllabus) return [];
  const current = sscBiologySyllabus('akueb', grade, 'biology')?.units.find(chapter => chapter.unitNumber === unit);
  if (!current) return [];
  const outcomes = current.subtopics.flatMap(subtopic => subtopic.slos);
  return (source.current_mapping ?? []).filter(mapping =>
    (mapping.grade ?? source.mapping_scope?.grade) === grade
    && outcomes.some(outcome => outcome.code === mapping.code && outcome.description === mapping.description),
  );
}

export function sscBiologyHasDiagram(question: QuestionData) {
  return Boolean(question.diagramBased || question.sourceRegion.diagramUrl
    || [question.questionText, ...Object.values(paperChoices(question.sourceRegion.choices))]
      .some(text => /!\[[^\]]*\]\(/.test(text)));
}
