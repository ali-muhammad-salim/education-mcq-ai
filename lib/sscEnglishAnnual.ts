import index from '@/data/english/ssc_annual_index.json';
import { englishAnswerKey } from '@/lib/sscEnglish';
import type { EnglishQuizSkill, EnglishRoman } from '@/lib/sscEnglishPractice';

type Section = [skill: EnglishQuizSkill, label: string, first: number, passage: number];
type AnnualIndex = {
  p1?: { pages: number[]; sections: Section[] };
  p2?: { readingPage: number; items: [number: string, page: number][] };
};

export type EnglishAnnualMcq = {
  number: number;
  page: number;
  passagePage: number;
  skill: EnglishQuizSkill;
  section: string;
  publishedKey?: string;
  acceptedChoices: string[];
  stem?: string;
  options?: readonly [string, string, string, string];
  compareSource?: boolean;
};

export type EnglishAnnualWritten = {
  number: string;
  page: number;
  passagePage?: number;
  type: 'crqs' | 'erqs';
  label: string;
  prompt?: string;
  points?: string[];
  marks?: number;
  figure?: { src: string; alt: string };
  compareSource?: boolean;
};

export type EnglishAnnualFilter = EnglishQuizSkill | 'crqs' | 'erqs';

export function englishAnnualFilter(filter: string | undefined): EnglishAnnualFilter | undefined {
  switch (filter) {
    case 'listening':
    case 'reading':
    case 'grammar':
    case 'crqs':
    case 'erqs':
      return filter;
    default:
      return undefined;
  }
}

export function englishAnnualPaper(roman: EnglishRoman, year: number) {
  const byYear = (roman === 'IX' ? index.ix : index.x) as unknown as Record<string, AnnualIndex>;
  const layout = byYear[String(year)];
  const keys = englishAnswerKey(roman, year);

  const mcqs = layout?.p1?.pages.flatMap((page, position): EnglishAnnualMcq[] => {
    const number = position + 1;
    const section = layout.p1?.sections.findLast(([, , first]) => number >= first);
    if (!section) return [];
    const [skill, label, , passagePage] = section;
    const publishedKey = keys?.[position];
    return [{ number, page, passagePage, skill, section: label, publishedKey, acceptedChoices: englishAcceptedChoices(publishedKey) }];
  }) ?? [];

  const written = layout?.p2?.items.map(([number, page]): EnglishAnnualWritten => {
    const group = number[0];
    return {
      number,
      page,
      passagePage: group === '1' ? layout.p2?.readingPage : undefined,
      type: group === '1' ? 'crqs' : 'erqs',
      label: group === '1' ? 'Reading response' : group === '2' ? 'Writing task 1' : 'Writing task 2',
    };
  }) ?? [];
  return { mcqs, written };
}

export function englishAcceptedChoices(key: string | undefined): string[] {
  if (key === 'All options accepted') return ['A', 'B', 'C', 'D'];
  return key && /^[A-D](?:, [A-D])*$/.test(key) ? key.split(', ') : [];
}
