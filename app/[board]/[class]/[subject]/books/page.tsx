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
  searchParams: Promise<{ view?: string; after?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) return {};
  return buildPublicMetadata({
    title: `${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title} Books, Resource & Pacing Guides`,
    description: `Browse recommended textbooks, official teaching & learning resource guides, and 28-week pacing guides for ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title}.`,
    path: `${scope.baseUrl}/books`,
  });
}

export default async function Page({ params, searchParams }: PageProps) {
  const [resolvedParams, resolvedSearch] = await Promise.all([params, searchParams]);
  const scope = studyScope(resolvedParams.board, resolvedParams.class, resolvedParams.subject);
  const path = scope ? `${scope.baseUrl}/books` : undefined;
  const jsonLd = scope && path
    ? [
        breadcrumbJsonLd([
          { name: scope.board.shortCode, path: `/${scope.board.id}` },
          { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
          { name: scope.meta.title, path: scope.baseUrl },
          { name: "Books & Guides", path },
        ]),
        collectionPageJsonLd({
          name: `${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title} Books & Resource Guides`,
          description: `Textbooks, resource guides, and instructional pacing guides for ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
          path,
          educationalLevel: `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`,
          about: `${scope.board.shortCode} ${scope.meta.title} Books`,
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
        type="textbook"
        guide={resolvedSearch.view === "guide"}
        pacing={resolvedSearch.view === "pacing"}
        after={resolvedSearch.after}
      />
    </>
  );
}
