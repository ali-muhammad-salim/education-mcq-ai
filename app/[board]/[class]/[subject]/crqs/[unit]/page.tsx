import type { Metadata } from 'next';
import ChapterTheoryUnitPage from '@/components/ChapterTheoryUnitPage';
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
  params: Promise<{ board: string; class: string; subject: string; unit: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) return {};
  const unitLabel = `Unit ${raw.unit}`;
  return buildPublicMetadata({
    title: `${unitLabel} CRQs — ${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title}`,
    description: `Study ${unitLabel} Constructed Response Questions (CRQs) for ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title} with worked solutions and SLO mapping.`,
    path: `${scope.baseUrl}/crqs/${encodeURIComponent(raw.unit)}`,
  });
}

export default async function Page({ params }: PageProps) {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  const path = scope ? `${scope.baseUrl}/crqs/${encodeURIComponent(raw.unit)}` : undefined;
  const unitLabel = `Unit ${raw.unit}`;
  const jsonLd = scope && path
    ? [
        breadcrumbJsonLd([
          { name: scope.board.shortCode, path: `/${scope.board.id}` },
          { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
          { name: scope.meta.title, path: scope.baseUrl },
          { name: 'Chapter-wise CRQs', path: `${scope.baseUrl}/crqs` },
          { name: unitLabel, path },
        ]),
        learningResourceJsonLd({
          name: `${unitLabel} CRQs — ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}`,
          description: `Constructed Response Questions (CRQs) and worked solutions for ${unitLabel} in ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
          path,
          learningResourceType: 'Practice Problems',
          educationalLevel: `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`,
          about: `${scope.meta.title} — ${unitLabel}`,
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
      <ChapterTheoryUnitPage params={Promise.resolve(raw)} mode="crqs" />
    </>
  );
}
