import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { withOptionalDbFallback } from "@/lib/db-fallback";
import { buildPublicMetadata } from "@/lib/seo";
import { assertStudyEvidence } from "@/services/study/library";
import { studyScope } from "@/services/study/navigation";
import { studyLabels, studyKinds } from "@/services/study/contracts";
import StudyReader, { type StudyReaderResource } from "@/components/StudyReader";
import type { TrailItem } from "@/components/rise/Trail";

export const dynamic = "force-dynamic";

async function loadStudyResource(id: string): Promise<{
  resource: StudyReaderResource;
  breadcrumbs: TrailItem[];
  subjectTitle: string;
  classLabel: string;
  boardShortCode: string;
} | null> {
  return withOptionalDbFallback(async () => {
    const found = await prisma.studyNote.findFirst({
      where: { id, status: "PUBLISHED", sourceDocumentId: { not: null } },
      select: { id: true },
    });
    if (!found) return null;

    let verified: Awaited<ReturnType<typeof assertStudyEvidence>>;
    try {
      verified = await prisma.$transaction((tx) => assertStudyEvidence(tx, id));
    } catch {
      return null;
    }

    const { note, content } = verified;
    if (note.status !== "PUBLISHED") return null;

    const [sections, subject] = await Promise.all([
      prisma.studyNote.findMany({
        where: {
          sourceDocumentId: note.sourceDocumentId,
          topicId: note.topicId,
          kind: note.kind,
          revision: note.revision,
          status: "PUBLISHED",
        },
        select: { id: true, partIndex: true, title: true },
        orderBy: { partIndex: "asc" },
      }),
      prisma.subject.findUniqueOrThrow({
        where: { id: note.topic.syllabusVersion.subjectId },
        include: {
          academicClass: { include: { programme: { include: { board: true } } } },
        },
      }),
    ]);

    const scope = studyScope(
      subject.academicClass.programme.board.shortCode,
      String(subject.academicClass.level),
      subject.name,
    );
    const chapterUrl = scope
      ? scope.baseUrl + "/study/" + encodeURIComponent(note.topicId)
      : "/study";
    const syllabusUrl = scope
      ? scope.baseUrl + "/syllabus"
      : "/syllabus/" + subject.id;

    const resource: StudyReaderResource = {
      id: note.id,
      content,
      kind: note.kind as (typeof studyKinds)[number],
      sources: note.sources.map((s) => ({
        id: s.artifactId,
        pageNumber: s.artifact.pageNumber,
      })),
      chapter: note.topic.name,
      libraryUrl: chapterUrl,
      syllabusUrl,
      revision: note.revision,
      partIndex: note.partIndex,
      partTotal: note.partTotal,
      sections,
    };

    const breadcrumbs: TrailItem[] = scope
      ? [
          { label: scope.board.shortCode, href: "/" + scope.board.id },
          {
            label: scope.classDef.name,
            href: "/" + scope.board.id + "/" + scope.classDef.roman,
          },
          { label: scope.meta.title, href: scope.baseUrl },
          { label: note.topic.name, href: chapterUrl },
          { label: content.title },
        ]
      : [
          { label: "Study", href: "/study" },
          { label: content.title },
        ];

    return {
      resource,
      breadcrumbs,
      subjectTitle: scope?.meta.title ?? subject.name,
      classLabel: scope?.classDef.name ?? subject.academicClass.name,
      boardShortCode:
        scope?.board.shortCode ?? subject.academicClass.programme.board.shortCode,
    };
  }, null);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const loaded = await loadStudyResource(id);
  const path = "/study/" + encodeURIComponent(id);

  if (!loaded) {
    return buildPublicMetadata({
      title: "Study Resource | Rise Learner",
      description:
        "Educator-reviewed chapter notes, formula sheets, numerical guides, and study material aligned with the AKU-EB syllabus.",
      path,
    });
  }

  const kindLabel = studyLabels[loaded.resource.kind] ?? "Study Resource";
  const title = `${loaded.resource.content.title} — ${loaded.classLabel} ${loaded.subjectTitle} (${loaded.boardShortCode}) | Rise Learner`;
  const description = `${kindLabel} for ${loaded.resource.chapter} (${loaded.boardShortCode} ${loaded.classLabel} ${loaded.subjectTitle}), educator-reviewed with original source page citations.`;

  return buildPublicMetadata({
    title,
    description,
    path,
    keywords: [
      loaded.boardShortCode,
      loaded.classLabel,
      loaded.subjectTitle,
      loaded.resource.chapter,
      kindLabel,
    ],
  });
}

export default async function StudyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const loaded = await loadStudyResource(id);
  return (
    <StudyReader
      id={id}
      initialResource={loaded?.resource ?? null}
      breadcrumbs={loaded?.breadcrumbs}
    />
  );
}
