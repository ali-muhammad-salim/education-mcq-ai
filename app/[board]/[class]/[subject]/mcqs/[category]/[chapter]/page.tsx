import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SubjectMcqsPage from '@/components/SubjectMcqsPage';
import { mcqCategories } from '@/lib/mcqCategories';
import { studyScope } from '@/services/study/navigation';
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  learningResourceJsonLd,
  serializeJsonLd,
} from '@/lib/seo';

export const revalidate = false;
export function generateStaticParams() { return []; }

type PageProps = {
  params: Promise<{ board: string; class: string; subject: string; category: string; chapter: string }>;
};

function formatChapterLabel(chapter: string): string {
  const decoded = decodeURIComponent(chapter);
  if (/^\d+$/.test(decoded)) return `Unit ${decoded}`;
  return decoded.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const values = await params;
  if (values.category !== 'chapter-wise' || !values.chapter) return {};
  const scope = studyScope(values.board, values.class, values.subject);
  if (!scope) return {};
  const chapterLabel = formatChapterLabel(values.chapter);
  return buildPublicMetadata({
    title: `${chapterLabel} MCQs — ${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title}`,
    description: `Practice ${chapterLabel} solved MCQs for ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title} with answer keys and explanations.`,
    path: `${scope.baseUrl}/mcqs/${values.category}/${encodeURIComponent(values.chapter)}`,
  });
}

export default async function Page({ params }: PageProps) {
  const values = await params;
  if (values.category !== 'chapter-wise' || !values.chapter) notFound();
  const category = mcqCategories.find(item => item.id === values.category);
  if (!category) notFound();

  const scope = studyScope(values.board, values.class, values.subject);
  const chapterLabel = formatChapterLabel(values.chapter);
  const path = scope ? `${scope.baseUrl}/mcqs/${values.category}/${encodeURIComponent(values.chapter)}` : undefined;
  const jsonLd = scope && path
    ? [
        breadcrumbJsonLd([
          { name: scope.board.shortCode, path: `/${scope.board.id}` },
          { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
          { name: scope.meta.title, path: scope.baseUrl },
          { name: 'MCQs', path: `${scope.baseUrl}/mcqs` },
          { name: category.label, path: `${scope.baseUrl}/mcqs/${category.id}` },
          { name: chapterLabel, path },
        ]),
        learningResourceJsonLd({
          name: `${chapterLabel} MCQs — ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}`,
          description: `Chapter-wise MCQ practice for ${chapterLabel} in ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
          path,
          learningResourceType: 'Practice Problems',
          educationalLevel: `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`,
          about: `${scope.meta.title} — ${chapterLabel}`,
        }),
      ]
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      )}
      <SubjectMcqsPage params={Promise.resolve(values)} category={category.key} chapter={values.chapter} />
    </>
  );
}
