import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SubjectMaterials from "@/components/SubjectMaterials";
import { studyScope } from "@/services/study/navigation";
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  collectionPageJsonLd,
  courseJsonLd,
  serializeJsonLd,
} from "@/lib/seo";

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
    title: `${scope.board.shortCode} Class ${scope.classDef.level} (${scope.classDef.roman}) ${scope.meta.title}: Past Papers, MCQs & Syllabus`,
    description: `Study ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title} with past papers, model papers, solved MCQs, CRQs, ERQs, e-marking notes, and official syllabus SLOs.`,
    path: scope.baseUrl,
  });
}

export default async function Page({ params }: PageProps) {
  const resolved = await params;
  const scope = studyScope(resolved.board, resolved.class, resolved.subject);
  if (!scope) notFound();

  const educationalLevel = `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`;
  const jsonLd = [
    breadcrumbJsonLd([
      { name: scope.board.shortCode, path: `/${scope.board.id}` },
      { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
      { name: scope.meta.title, path: scope.baseUrl },
    ]),
    collectionPageJsonLd({
      name: `${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}`,
      description: scope.meta.description,
      path: scope.baseUrl,
      educationalLevel,
      about: `${scope.board.shortCode} ${scope.meta.title}`,
    }),
    courseJsonLd({
      name: `${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}`,
      description: scope.meta.description,
      path: scope.baseUrl,
      educationalLevel,
      courseCode: scope.meta.code ? `${scope.meta.code}-${scope.classDef.roman}` : undefined,
    }),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <SubjectMaterials params={resolved} />
    </>
  );
}
