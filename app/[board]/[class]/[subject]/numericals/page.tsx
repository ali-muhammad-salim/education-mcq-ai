import type { Metadata } from 'next';
import SubjectTheoryPage from '@/components/SubjectTheoryPage';
import { studyScope } from '@/services/study/navigation';
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  collectionPageJsonLd,
  serializeJsonLd,
} from '@/lib/seo';

export const revalidate = false;
export function generateStaticParams() { return []; }

type PageProps = {
  params: Promise<{ board: string; class: string; subject: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) return {};
  return buildPublicMetadata({
    title: `${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title} Worked Numericals`,
    description: `Solve ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title} chapter-wise worked numerical problems with formulas, SI units, and step-by-step solutions.`,
    path: `${scope.baseUrl}/numericals`,
  });
}

export default async function Page({ params }: PageProps) {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  const path = scope ? `${scope.baseUrl}/numericals` : undefined;
  const jsonLd = scope && path
    ? [
        breadcrumbJsonLd([
          { name: scope.board.shortCode, path: `/${scope.board.id}` },
          { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
          { name: scope.meta.title, path: scope.baseUrl },
          { name: 'Chapter-wise Numericals', path },
        ]),
        collectionPageJsonLd({
          name: `${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title} Worked Numericals`,
          description: `Step-by-step numerical problems organized by chapter for ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
          path,
          educationalLevel: `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`,
          about: `${scope.board.shortCode} ${scope.meta.title} Numericals`,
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
      <SubjectTheoryPage params={Promise.resolve(raw)} mode="numericals" />
    </>
  );
}
