import type { PaperData, QuestionData } from './paperDataService';
import mcqs from '@/data/biology/ssc1_2023_past_mcqs.json';
import theory from '@/data/biology/ssc1_2023_past_crqs.json';
import manifest from '@/data/biology/ssc1_2023_source_manifest.json';

type SourceItem = (typeof mcqs)[number] | (typeof theory)[number];

function question(item: SourceItem, component: 'P1' | 'P2'): QuestionData {
  const number = String(item.questionNumber);
  const choice = 'options' in item;
  const mapped = item.current_mapping[0];
  const accepted = choice && /^[A-D](?:,\s*[A-D])+$/.test(item.official_answer)
    ? item.official_answer.split(',').map(letter => letter.trim())
    : undefined;
  return {
    id: `bio-ix-2023-${component.toLowerCase()}-q${number}`,
    questionNumber: number,
    questionText: choice ? item.stem : item.questionText,
    questionType: choice ? 'MULTIPLE_CHOICE' : item.choiceGroup ? 'EXTENDED_RESPONSE' : 'CONSTRUCTED_RESPONSE',
    marks: item.marks,
    difficulty: item.cognitiveLevel,
    isDiagram: item.isDiagram,
    diagramBased: item.isDiagram,
    sourceRegion: {
      choices: choice ? item.options : undefined,
      correct_answer: choice ? item.correctOption : undefined,
      official_answer: choice ? item.official_answer : undefined,
      accepted_options: accepted,
      score_accepted_options: accepted ? true : undefined,
      solved_correct_option: choice ? item.solved_correct_option : undefined,
      answer_status: choice ? item.answerStatus : 'SUPPLEMENTARY_SOLUTION',
      answer_origin: choice ? item.answer_origin : undefined,
      answer_review_note: choice ? item.answer_review_note : undefined,
      explanation: choice ? item.explanation : undefined,
      option_feedback: choice ? item.option_feedback : undefined,
      model_answer: choice ? undefined : item.modelAnswer,
      model_answer_origin: choice ? undefined : (item as any).modelAnswerOrigin,
      official_marking_notes: choice ? undefined : item.officialMarkingNotes,
      choice_instruction: choice ? undefined : item.choiceInstruction,
      choice_group: choice ? undefined : item.choiceGroup,
      better_response_image: choice ? undefined : item.betterResponseImage,
      weaker_response_image: choice ? undefined : item.weakerResponseImage,
      original_reference_verified: true,
      original_reference_source: choice ? manifest.sources.key.url : manifest.sources.em.url,
      slo: item.originalSlo,
      current_slo: item.current_slo,
      current_mapping: item.current_mapping,
      mapping_scope: item.mapping_scope,
      mapping_status: item.mappingStatus,
      mapping_reason: item.mappingReason,
      syllabus_edition: item.syllabusEdition,
      in_syllabus: item.in_syllabus,
      out_of_syllabus: item.out_of_syllabus,
      current_syllabus_reviewed: true,
      syllabus_reviewed: true,
      slo_text: item.sloText,
      cognitive_level: item.cognitiveLevel,
      diagramUrl: item.diagramUrl || undefined,
      pageNumber: item.pageNumber,
      source_sha256: item.sourceSha256,
    },
    topics: mapped ? [{ topic: { name: mapped.topic, topicNumber: item.unitNumber ? String(item.unitNumber) : undefined } }] : [],
    slos: mapped ? [{ slo: { code: mapped.code, description: mapped.description } }] : [],
  };
}

export const biology2023Papers: PaperData[] = (['P1', 'P2'] as const).map(component => ({
  id: `BIO-IX-2023-${component}`,
  paperCode: `BIO-IX-2023-${component}`,
  title: `Biology SSC-I 2023 Annual Examination Paper ${component === 'P1' ? 'I' : 'II'}`,
  examYear: 2023,
  examSession: 'Annual Examination 2023',
  examType: 'ANNUAL',
  totalMarks: component === 'P1' ? 40 : 25,
  durationMinutes: component === 'P1' ? 70 : 110,
  fileUrl: manifest.sources[component === 'P1' ? 'p1' : 'p2'].url,
  academicClass: { name: 'Class IX', level: 9 },
  subject: { id: 'biology-ix', name: 'Biology', code: 'BIO' },
  questions: (component === 'P1' ? mcqs : theory).map(item => question(item, component)),
}));
