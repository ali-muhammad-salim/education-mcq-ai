import archive from '@/data/english/ssc_sources.json';
import answerKeys from '@/data/english/ssc_answer_keys.json';
import { englishPractice, type EnglishQuizSkill, type EnglishRoman } from '@/lib/sscEnglishPractice';
import type { PaperData, QuestionData } from '@/lib/paperDataService';

export const englishSyllabusUrl = 'https://files.akuebresources.com/2026/04/English-Compulsory-IX-X-Syllabus-2025.pdf';
export const englishResourceGuide = 'https://a.storyblok.com/f/289824724335130/280805/dadbc175c4/resource-guide-2025-ssc-english-compulsory.pdf';
export const englishSkills = {
  listening: 'Listening and speaking',
  reading: 'Reading comprehension',
  grammar: 'Grammar and vocabulary in context',
  writing: 'Writing',
};

export function sscEnglishRoman(board: string, grade: number, subject: string): EnglishRoman | null {
  if (board !== 'akueb' || subject !== 'english-compulsory') return null;
  if (grade === 9) return 'IX';
  if (grade === 10) return 'X';
  return null;
}

export const englishBase = (roman: EnglishRoman) => `/akueb/${roman}/english-compulsory`;

const labels = {
  'paper-1': 'Paper I',
  'paper-2': 'Paper II',
  key: 'Paper I answer key',
  'reference-key': 'Paper I reference key',
  marking: 'Paper II e-marking notes',
  audio: 'Listening audio',
  transcript: 'Listening passages',
  instructions: 'Listening instructions',
};

export type EnglishSource = { year: number; model: boolean; kind: keyof typeof labels; url: string };

export function englishSources(roman: EnglishRoman) {
  const documents = (roman === 'IX' ? archive.ix : archive.x) as EnglishSource[];
  return documents.map(document => ({
    ...document,
    label: labels[document.kind],
    id: `${document.model ? 'model-' : ''}${document.year}-${document.kind}`,
  }));
}

export function englishAnswerKey(roman: EnglishRoman, year: number) {
  const keys: Record<string, string[]> = roman === 'IX' ? answerKeys.ix : answerKeys.x;
  return keys[String(year)];
}

export const englishPaperDirectory = (['IX', 'X'] as const).flatMap(roman =>
  englishSources(roman).filter(doc => doc.kind === 'paper-1' || doc.kind === 'paper-2').map(doc => {
    const paperCode = `ENG-${roman}-${doc.model ? 'MODEL-' : ''}${doc.year}-P${doc.kind === 'paper-1' ? 1 : 2}`;
    return {
      paperCode,
      id: paperCode,
      href: `${englishBase(roman)}/${doc.model ? 'model-papers' : 'pastpapers'}?source=${doc.id}`,
      fileUrl: doc.url,
      examYear: doc.year,
      examSession: doc.model ? 'Model Examination' : 'Annual Examination',
      title: `English Compulsory Class ${roman} ${doc.year} ${doc.model ? 'Model ' : ''}${doc.label}`,
      academicClass: { name: `Class ${roman}`, level: roman === 'IX' ? 9 : 10 },
      subject: { name: 'English Compulsory' },
      _count: { questions: 0 },
    };
  }));

export function englishArchivedPaper(code: string): PaperData | undefined {
  const entry = englishPaperDirectory.find(paper => paper.paperCode === code);
  if (!entry) return undefined;
  return {
    ...entry,
    examType: code.includes('-MODEL-') ? 'MODEL_EXAM' : 'ANNUAL',
    subject: { ...entry.subject, id: `english-compulsory-${entry.academicClass.level}`, code: 'ENG' },
    questions: [],
  };
}

export function englishQuizQuestions(roman: EnglishRoman, skill: EnglishQuizSkill): QuestionData[] {
  const bank = englishPractice[roman];
  return bank.mcqs[skill].map(([slo, question, choices, answer, reasons], index) => {
    const number = String(index + 1);
    const feedback = Array.from('ABCD', (key, i) => ({ key, reason: reasons[i] }));
    return {
      id: `eng-${roman.toLowerCase()}-${skill}-${number}`,
      questionNumber: number,
      questionText: skill === 'reading' ? `${bank.reading}\n\n${question}` : question,
      questionType: 'MULTIPLE_CHOICE',
      marks: 1,
      sourceRegion: {
        choices: Object.fromEntries(Array.from('ABCD', (key, i) => [key, choices[i]])),
        correct_answer: answer,
        explanation: feedback.find(option => option.key === answer)?.reason,
        option_feedback: feedback,
        current_slo: slo,
        current_syllabus_reviewed: true,
        answer_origin: 'PROJECT_SOLVED',
      },
    };
  });
}

export function englishQuizPaper(code: string): PaperData | undefined {
  const match = /^ENG-(IX|X)-SKILL-(LISTENING|READING|GRAMMAR)$/.exec(code);
  if (!match) return undefined;
  const roman = match[1] as EnglishRoman;
  const skill = match[2].toLowerCase() as EnglishQuizSkill;
  return {
    id: code, paperCode: code, title: `Class ${roman} English · ${englishSkills[skill]}`,
    examYear: 2026, examSession: 'RiseLearner original practice',
    academicClass: { name: `Class ${roman}`, level: roman === 'IX' ? 9 : 10 },
    subject: { id: 'english-compulsory', name: 'English Compulsory', code: 'ENG' },
    questions: englishQuizQuestions(roman, skill),
  };
}
