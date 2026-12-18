import type { Metadata } from "next";
import React from "react";
import styles from "@/components/rise/discovery.module.css";
import { notFound } from "next/navigation";
import Trail from "@/components/rise/Trail";
import {
  CLASS_DEFINITIONS,
  SUPPORTED_BOARDS,
  getClassSubjects,
  normalizeBoardId,
  normalizeClassRoman,
} from "@/lib/boardHierarchy";
import ClassSubjectsClient from "./ClassSubjectsClient";
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  collectionPageJsonLd,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ board: string; class: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { board: rawBoard, class: rawClass } = await params;
  const board = SUPPORTED_BOARDS.find((b) => b.id === normalizeBoardId(rawBoard));
  const classRoman = normalizeClassRoman(rawClass);
  if (!board || !classRoman) return {};
  const classDef = CLASS_DEFINITIONS[classRoman];
  return buildPublicMetadata({
    title: `${board.shortCode} ${classDef.name} (${classDef.stageLabel}) Subjects & Past Papers`,
    description: `Browse ${board.shortCode} ${classDef.name} (Grade ${classDef.level}, ${classDef.stageLabel}) subjects, past papers, model papers, solved MCQs, and syllabus SLOs.`,
    path: `/${board.id}/${classDef.roman}`,
  });
}

export default async function ClassPage({ params }: PageProps) {
  const { board: rawBoard, class: rawClass } = await params;
  const boardId = normalizeBoardId(rawBoard);
  const classRoman = normalizeClassRoman(rawClass);

  if (!classRoman) {
    notFound();
  }

  const data = await getClassSubjects(boardId, classRoman);

  if (!data || !data.board || !data.classDef) {
    notFound();
  }

  const { board, classDef, subjects } = data;
  const path = `/${board.id}/${classDef.roman}`;
  const jsonLd = [
    breadcrumbJsonLd([
      { name: board.shortCode, path: `/${board.id}` },
      { name: classDef.name, path },
    ]),
    collectionPageJsonLd({
      name: `${board.shortCode} ${classDef.name} (${classDef.stageLabel}) Subjects`,
      description: classDef.description,
      path,
      educationalLevel: `${classDef.stageLabel} (Class ${classDef.level})`,
      about: `${board.fullName} ${classDef.name}`,
    }),
  ];

  return (
    <div className="rise-ui">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <div className={styles.shell}>
        <Trail
          items={[
            { label: board.shortCode, href: `/${board.id}` },
            { label: classDef.name },
          ]}
        />

        <ClassSubjectsClient
          board={board}
          classDef={classDef}
          initialSubjects={subjects}
        />
      </div>
    </div>
  );
}
