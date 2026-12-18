import type { Metadata } from "next";
import ChapterStudy from "@/components/ChapterStudy";
import { studyScope } from "@/services/study/navigation";
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  collectionPageJsonLd,
  serializeJsonLd,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ kind?: string }>;
  params: Promise<{ board: string; class: string; subject: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) return {};
  return buildPublicMetadata({
    title: `${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title} Chapters & Study Library`,
    description: `Browse syllabus chapters, study notes, formula sheets, revision guides, and practice sets for ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title}.`,
    path: `${scope.baseUrl}/study`,
  });
}

export default async function Page({ params, searchParams }: PageProps) {
  const [resolvedParams, resolvedSearch] = await Promise.all([params, searchParams]);
  const scope = studyScope(resolvedParams.board, resolvedParams.class, resolvedParams.subject);
  const path = scope ? `${scope.baseUrl}/study` : undefined;
  const jsonLd = scope && path
    ? [
        breadcrumbJsonLd([
          { name: scope.board.shortCode, path: `/${scope.board.id}` },
          { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
          { name: scope.meta.title, path: scope.baseUrl },
          { name: "Chapters & Study", path },
        ]),
        collectionPageJsonLd({
          name: `${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title} Chapters`,
          description: `Chapter-wise study resources and learning outcomes for ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
          path,
          educationalLevel: `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`,
          about: `${scope.board.shortCode} ${scope.meta.title} Study Library`,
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
      <ChapterStudy params={resolvedParams} kind={resolvedSearch.kind} />
    </>
  );
}
