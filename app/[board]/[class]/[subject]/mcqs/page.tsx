import type { Metadata } from 'next';
import SubjectMcqsPage from '@/components/SubjectMcqsPage';
import { studyScope } from '@/services/study/navigation';
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  collectionPageJsonLd,
  serializeJsonLd,
} from '@/lib/seo';

type PageProps = {
  params: Promise<{ board: string; class: string; subject: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) return {};
  return buildPublicMetadata({
    title: `${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title} Solved MCQs & Practice Quizzes`,
    description: `Practice ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title} chapter-wise MCQs, past paper MCQs, and timed quizzes with worked explanations.`,
    path: `${scope.baseUrl}/mcqs`,
  });
}

export default async function Page({ params }: PageProps) {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  const path = scope ? `${scope.baseUrl}/mcqs` : undefined;
  const jsonLd = scope && path
    ? [
        breadcrumbJsonLd([
          { name: scope.board.shortCode, path: `/${scope.board.id}` },
          { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
          { name: scope.meta.title, path: scope.baseUrl },
          { name: 'MCQs', path },
        ]),
        collectionPageJsonLd({
          name: `${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title} MCQs`,
          description: `Solved chapter-wise and past-paper MCQs for ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
          path,
          educationalLevel: `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`,
          about: `${scope.board.shortCode} ${scope.meta.title} MCQs`,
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
      <SubjectMcqsPage params={Promise.resolve(raw)} />
    </>
  );
}
