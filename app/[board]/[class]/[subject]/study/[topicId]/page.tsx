import type { Metadata } from "next";
import ChapterStudy from "@/components/ChapterStudy";
import { studyChapters, studyScope } from "@/services/study/navigation";
import { withOptionalDbFallback } from "@/lib/db-fallback";
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  learningResourceJsonLd,
  serializeJsonLd,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{
    board: string;
    class: string;
    subject: string;
    topicId: string;
  }>;
  searchParams: Promise<{ kind?: string | string[] }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) return {};
  const chapters = await withOptionalDbFallback(() => studyChapters(scope), []);
  const chapter = chapters.find((c) => c.id === raw.topicId);
  const chapterTitle = chapter
    ? `${chapter.topicNumber ? `Unit ${chapter.topicNumber}: ` : ""}${chapter.name}`
    : `Chapter ${raw.topicId.replace(/^syllabus-/, "")}`;
  return buildPublicMetadata({
    title: `${chapterTitle} — ${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title}`,
    description: `Study ${chapterTitle} for ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title}: chapter notes, formula sheets, worked problems, and chapter quizzes.`,
    path: `${scope.baseUrl}/study/${encodeURIComponent(raw.topicId)}`,
  });
}

export default async function Page({ params, searchParams }: PageProps) {
  const [resolvedParams, query] = await Promise.all([params, searchParams]);
  const scope = studyScope(resolvedParams.board, resolvedParams.class, resolvedParams.subject);
  const path = scope ? `${scope.baseUrl}/study/${encodeURIComponent(resolvedParams.topicId)}` : undefined;
  const chapterLabel = `Chapter ${resolvedParams.topicId.replace(/^syllabus-/, "")}`;
  const jsonLd = scope && path
    ? [
        breadcrumbJsonLd([
          { name: scope.board.shortCode, path: `/${scope.board.id}` },
          { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
          { name: scope.meta.title, path: scope.baseUrl },
          { name: "Chapters & Study", path: `${scope.baseUrl}/study` },
          { name: chapterLabel, path },
        ]),
        learningResourceJsonLd({
          name: `${chapterLabel} — ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}`,
          description: `Chapter study resources for ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
          path,
          learningResourceType: "Chapter Study Guide",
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
      <ChapterStudy
        params={resolvedParams}
        kind={
          typeof query.kind === "string"
            ? query.kind
            : query.kind
              ? "INVALID"
              : undefined
        }
      />
    </>
  );
}
