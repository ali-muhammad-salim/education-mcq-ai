import type { Metadata } from "next";
import SubjectResourceList from "@/components/SubjectResourceList";
import { studyScope } from "@/services/study/navigation";
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  collectionPageJsonLd,
  serializeJsonLd,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ board: string; class: string; subject: string }>;
  searchParams: Promise<{ view?: string; after?: string; source?: string; practice?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) return {};
  return buildPublicMetadata({
    title: `${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title} Past Papers (Solved & PDFs)`,
    description: `Browse ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title} annual past papers, official MCQ answer keys, e-marking notes, and original PDFs.`,
    path: `${scope.baseUrl}/pastpapers`,
  });
}

export default async function Page({ params, searchParams }: PageProps) {
  const [resolvedParams, resolvedSearch] = await Promise.all([params, searchParams]);
  const scope = studyScope(resolvedParams.board, resolvedParams.class, resolvedParams.subject);
  const path = scope ? `${scope.baseUrl}/pastpapers` : undefined;
  const jsonLd = scope && path
    ? [
        breadcrumbJsonLd([
          { name: scope.board.shortCode, path: `/${scope.board.id}` },
          { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
          { name: scope.meta.title, path: scope.baseUrl },
          { name: "Past Papers", path },
        ]),
        collectionPageJsonLd({
          name: `${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title} Past Papers`,
          description: `Annual past papers, official answer keys, and e-marking notes for ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
          path,
          educationalLevel: `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`,
          about: `${scope.board.shortCode} ${scope.meta.title} Past Papers`,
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
      <SubjectResourceList
        params={resolvedParams}
        type="past_paper"
        guide={resolvedSearch.view === "guide"}
        after={resolvedSearch.after}
        source={resolvedSearch.source}
        practice={resolvedSearch.practice}
      />
    </>
  );
}
