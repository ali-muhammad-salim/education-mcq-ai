import ix from '@/data/urdu/ssc_ix_sources.json';
import x from '@/data/urdu/ssc_x_sources.json';
import ixDigital from '@/data/urdu/ssc_ix_digital_archive.json';
import xDigital from '@/data/urdu/ssc_x_digital_archive.json';
import { urdu2026Objective } from '@/data/urdu/ssc_2026_objective';
import { urdu2026Written } from '@/data/urdu/ssc_2026_written';
import { urduIx2026ModelObjective } from '@/data/urdu/ssc_ix_2026_model_objective';
import { urduX2020ModelObjective } from '@/data/urdu/ssc_x_2020_model_objective';
import { urduModelWritten } from '@/data/urdu/ssc_model_written';
import passages from '@/data/urdu/ssc_passages.json';
import type { EnglishAnnualMcq, EnglishAnnualWritten } from '@/lib/sscEnglishAnnual';
import type { PaperData } from '@/lib/paperDataService';

export type UrduRoman = 'IX' | 'X';
const labels = {
  'paper-1': 'Paper I',
  'paper-2': 'Paper II',
  key: 'Answer key',
  'reference-key': 'Reference answer key',
  marking: 'E-marking notes',
  audio: 'Listening recording',
  transcript: 'Listening passages',
  instructions: 'Listening instructions',
  syllabus: 'Syllabus',
  book: 'Textbook',
};
export const urduSkills = {
  listening: 'Listening',
  reading: 'Reading comprehension',
  grammar: 'Grammar and language use',
};
export type UrduSkill = keyof typeof urduSkills;
type UrduSource = {
  year: number | null;
  model: boolean;
  kind: keyof typeof labels;
  url: string;
  sections?: [UrduSkill, [page: number, count: number][]][];
  writtenPages?: number[];
  answers?: Record<string, string[]>;
};

type UrduDigitalYear = {
  objective: { page: number; stem: string; options: string[] }[];
  written: { page: number; lines: string[]; figure?: string }[];
};

const archivedDigital: Record<UrduRoman, Record<string, UrduDigitalYear>> = {
  IX: ixDigital,
  X: xDigital,
};

function paperText(text: string) {
  return text.replace(/�+/g, '[…]');
}

export function hasUrduDigitalModel(roman: UrduRoman, paper: UrduSource) {
  return paper.model && paper.year === (roman === 'IX' ? 2026 : 2020)
    && (paper.kind === 'paper-1' || paper.kind === 'paper-2');
}

export function sscUrduRoman(board: string, grade: number, subject: string): UrduRoman | null {
  if (board !== 'akueb' || subject !== 'urdu-compulsory') return null;
  if (grade === 9) return 'IX';
  if (grade === 10) return 'X';
  return null;
}

export const urduBase = (roman: UrduRoman) => `/akueb/${roman}/urdu-compulsory`;

export function urduSources(roman: UrduRoman) {
  const sources = (roman === 'IX' ? ix : x) as UrduSource[];
  return sources.map(source => ({
    ...source, label: labels[source.kind],
    id: [source.model ? 'model' : null, source.year, source.kind].filter(Boolean).join('-'),
  }));
}

export function urduPaperText(roman: UrduRoman, paper: UrduSource) {
  const catalog: Record<string, Record<string, string[]>> = passages;
  const session = `${roman.toLowerCase()}-${paper.model ? 'model-' : ''}${paper.year}`;
  return {
    reading: paper.kind === 'paper-1' ? catalog[`${session}-paper-1`] : undefined,
    listening: paper.kind === 'paper-1' ? catalog[`${session}-transcript`] : undefined,
    written: paper.kind === 'paper-2' ? catalog[`${session}-paper-2`] : undefined,
  };
}

export function urduQuestions(roman: UrduRoman, paper: UrduSource) {
  const sourceKey = urduSources(roman).find(item => !paper.model && item.kind === 'key' && item.year === paper.year);
  const is2026Annual = paper.year === 2026 && !paper.model;
  const digitalModel = hasUrduDigitalModel(roman, paper);
  const classXModel = digitalModel && roman === 'X';
  const objective = digitalModel ? (roman === 'IX' ? urduIx2026ModelObjective : urduX2020ModelObjective)
    : is2026Annual ? urdu2026Objective[roman] : undefined;
  let number = 0;
  const recentMcqs = paper.sections?.flatMap(([skill, pages]): EnglishAnnualMcq[] =>
    pages.flatMap(([page, count], index) => Array.from({ length: count }, () => {
      number++;
      const acceptedChoices = sourceKey?.answers?.[number] ?? [];
      const firstPassage = index < (skill === 'listening' || classXModel ? 2 : 1);
      const secondReadingPage = classXModel ? 9 : 8;
      const passagePage = skill === 'reading' ? (firstPassage ? 6 : secondReadingPage)
        : skill === 'listening' ? (firstPassage ? 2 : 4) : page;
      const section = skill === 'grammar' ? urduSkills[skill]
        : `${urduSkills[skill]} · Passage ${firstPassage ? 1 : 2}`;
      const item = objective?.[number - 1];
      return { number, page, passagePage, skill, section, acceptedChoices, stem: item?.[0],
        options: item ? [item[1], item[2], item[3], item[4]] : undefined,
        publishedKey: acceptedChoices.length ? acceptedChoices.join(', ') : undefined };
    }))) ?? [];
  const archived = !paper.model && paper.year ? archivedDigital[roman][paper.year] : undefined;
  const mcqs = archived && paper.kind === 'paper-1'
    ? archived.objective.map(({ page, stem, options: [a, b, c, d] }, index): EnglishAnnualMcq => {
      const number = index + 1;
      const skill = number <= 16 ? 'listening' : 'reading';
      const firstPassage = number <= 8 || (number >= 17 && number <= 23);
      const readingSecondPage = roman === 'X' && paper.year && [2016, 2017, 2018].includes(paper.year) ? 9 : 8;
      const passagePage = skill === 'listening' ? (firstPassage ? 2 : 4) : (firstPassage ? 6 : readingSecondPage);
      const printed = [stem, a, b, c, d];
      const acceptedChoices = sourceKey?.answers?.[number] ?? [];
      return {
        number, page, passagePage, skill,
        section: `${urduSkills[skill]} · Passage ${firstPassage ? 1 : 2}`,
        stem: paperText(stem), options: [paperText(a), paperText(b), paperText(c), paperText(d)],
        compareSource: printed.some(text => text.includes('�') || /خط\s*کشیدہ/.test(text)),
        acceptedChoices,
        publishedKey: acceptedChoices.length ? acceptedChoices.join(', ') : undefined,
      };
    })
    : recentMcqs;
  const labels = ['Prose', 'Poetry', 'Commentary', 'Creative writing', 'Letter writing'];
  const detailedWritten = digitalModel ? urduModelWritten[roman] : is2026Annual ? urdu2026Written[roman] : undefined;
  const written: EnglishAnnualWritten[] = detailedWritten && paper.kind === 'paper-2'
    ? detailedWritten.map(part => {
      const group = Number(part.number[0]);
      const assetYear = paper.model ? `model-${paper.year}` : paper.year;
      return {
        number: part.number,
        page: part.page,
        passagePage: part.sourceText ? part.page : undefined,
        type: group <= 2 ? 'crqs' : 'erqs',
        label: labels[group - 1],
        prompt: part.prompt,
        points: part.points,
        marks: part.marks,
        figure: part.imageAlt ? {
          src: `/materials/ssc/urdu/urdu-${roman.toLowerCase()}-${assetYear}-paper-2-q4.webp`,
          alt: part.imageAlt,
        } : undefined,
      };
    })
    : archived && paper.kind === 'paper-2'
      ? archived.written.map((part, index) => ({
        number: String(index + 1),
        page: part.page,
        type: index < 2 ? 'crqs' : 'erqs',
        label: labels[index],
        prompt: part.lines.map(paperText).join('\n'),
        marks: [7, 8, 7, 15, 8][index],
        compareSource: part.lines.some(line => line.includes('�')),
        figure: part.figure ? {
          src: `/materials/ssc/urdu/${part.figure}`,
          alt: 'Illustration printed with Question 4',
        } : undefined,
      }))
      : paper.writtenPages?.map((page, index) => ({
      number: String(index + 1), page, type: index < 2 ? 'crqs' : 'erqs', label: labels[index],
    })) ?? [];
  return { mcqs, written };
}

export const urduPaperDirectory = (['IX', 'X'] as const).flatMap(roman =>
  urduSources(roman).filter(source => source.year !== null && (source.kind === 'paper-1' || source.kind === 'paper-2'))
    .map(source => {
      const paperCode = `URD-${roman}-${source.model ? 'MODEL-' : ''}${source.year}-P${source.kind === 'paper-1' ? 1 : 2}`;
      return {
        paperCode, id: paperCode,
        href: `${urduBase(roman)}/${source.model ? 'model-papers' : 'pastpapers'}?source=${source.id}`,
        fileUrl: source.url, examYear: source.year!,
        examSession: source.model ? 'Model Examination' : 'Annual Examination',
        title: `Urdu Compulsory Class ${roman} ${source.year} ${source.model ? 'Model ' : ''}Paper ${source.kind === 'paper-1' ? 'I' : 'II'}`,
        academicClass: { name: `Class ${roman}`, level: roman === 'IX' ? 9 : 10 },
        subject: { name: 'Urdu Compulsory' },
        _count: { questions: 0 },
      };
    }));

export function urduArchivedPaper(code: string): PaperData | undefined {
  const entry = urduPaperDirectory.find(paper => paper.paperCode === code);
  if (!entry) return undefined;
  return {
    ...entry, examType: code.includes('-MODEL-') ? 'MODEL_EXAM' : 'ANNUAL',
    subject: { ...entry.subject, id: `urdu-compulsory-${entry.academicClass.level}`, code: 'URD' },
    questions: [],
  };
}
