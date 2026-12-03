import { hsscChemistrySyllabus } from '@/lib/hsscChemistrySyllabus';
import { Prisma } from "@prisma/client";
import {publishedStudyWhere} from './visibility';
import prisma from "@/lib/prisma";
import {
  CLASS_DEFINITIONS,
  SUPPORTED_BOARDS,
  normalizeBoardId,
  normalizeClassRoman,
} from "@/lib/boardCatalog";
import { getSubjectMeta } from "@/lib/subjectMetadata";
import { studyKinds } from "./contracts";
import physicsIX from "@/data/physics/ssc1_exact_syllabus.json";
import physicsX from "@/data/physics/ssc2_exact_syllabus.json";

import csIX from "@/data/computer-science/ssc1_exact_syllabus.json";
import csX from "@/data/computer-science/ssc2_exact_syllabus.json";
import chemIX from "@/data/chemistry/ssc1_exact_syllabus.json";
import chemX from "@/data/chemistry/ssc2_exact_syllabus.json";
import mathIX from "@/data/mathematics/ssc1_exact_syllabus.json";
import mathX from "@/data/mathematics/ssc2_exact_syllabus.json";
import { hsscComputerScienceSyllabus } from "@/lib/hsscComputerScienceSyllabus";
import { hsscPhysicsSyllabus } from "@/lib/hsscPhysicsSyllabus";
import { hsscBiologySyllabus } from "@/lib/hsscBiologySyllabus";
import { hsscMathematicsSyllabus } from "@/lib/hsscMathematicsSyllabus";
import { sscBiologySyllabus } from "@/lib/sscBiologySyllabus";

function syllabusChapters(scope: NonNullable<ReturnType<typeof studyScope>>) {
  const hssc = hsscPhysicsSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug)
    ?? hsscBiologySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug)
    ?? hsscComputerScienceSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug)
    ?? hsscMathematicsSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug)
    ?? hsscChemistrySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  const biology = sscBiologySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  if (
    scope.board.id !== "akueb" ||
    normalizeBoardId(scope.board.shortCode) !== scope.board.id ||
    (!biology && !hssc && !["physics", "computer-science", "chemistry", "mathematics"].includes(scope.meta.slug)) ||
    (![9, 10].includes(scope.classDef.level) && !hssc)
  )
    return [];
  const units =
    biology?.units ?? hssc?.units ?? (scope.meta.slug === "computer-science"
      ? scope.classDef.level === 9
        ? csIX
        : csX
      : scope.meta.slug === "chemistry"
        ? scope.classDef.level === 9
          ? chemIX
          : chemX
        : scope.meta.slug === "mathematics"
          ? scope.classDef.level === 9
            ? mathIX
            : mathX
          : scope.classDef.level === 9
            ? physicsIX
            : physicsX);
  return units.map((unit) => ({
    id: "syllabus-" + unit.unitNumber,
    name: unit.name,
    topicNumber: String(unit.unitNumber),
    syllabusVersion: { subject: { name: scope.meta.title } },
    kinds: studyKinds.map((kind) => ({ kind, count: 0 })),
  }));
}

// Shared with the public list: navigation must never advertise withdrawn evidence,
// incomplete editions, or resources belonging to an outdated curriculum.
export {publishedStudyWhere} from './visibility';
import { isBundledMathematics, mathematicsStoreUnavailable } from '@/services/materials/mathematicsAvailability';
export function studyScope(
  rawBoard: string,
  rawClass: string,
  rawSubject: string,
) {
  const board = SUPPORTED_BOARDS.find(
    (b) => b.id === normalizeBoardId(rawBoard),
  );
  const roman = normalizeClassRoman(rawClass);
  const meta = getSubjectMeta(rawSubject);
  if (!board || !roman || !meta.slug) return null;
  return {
    board,
    classDef: CLASS_DEFINITIONS[roman],
    meta,
    baseUrl: `/${board.id}/${roman}/${meta.slug}`,
  };
}

export async function studyChapters(
  scope: NonNullable<ReturnType<typeof studyScope>>,
) {
  return storedStudyChapters(scope).catch(error => {
    const { board, classDef, meta } = scope;
    const bundled = isBundledMathematics(board.id, classDef.level, meta.slug) || hsscMathematicsSyllabus(board.id, classDef.level, meta.slug) || hsscChemistrySyllabus(board.id, classDef.level, meta.slug) || hsscBiologySyllabus(board.id, classDef.level, meta.slug);
    if (bundled && mathematicsStoreUnavailable(error)) return syllabusChapters(scope);
    throw error;
  });
}

async function storedStudyChapters(
  scope: NonNullable<ReturnType<typeof studyScope>>,
) {
  const hssc = hsscPhysicsSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug)
    ?? hsscBiologySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug)
    ?? hsscComputerScienceSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug)
    ?? hsscMathematicsSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug)
    ?? hsscChemistrySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  const biology = sscBiologySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  // Resolve within the selected board AND class. The same subject name is not
  // sufficient to identify a curriculum.
  const subjects = await prisma.subject.findMany({
    where: {
      academicClass: {
        level: scope.classDef.level,
        programme: {
          board: {
            shortCode: { equals: scope.board.shortCode, mode: "insensitive" },
          },
        },
      },
    },
    select: { id: true, name: true },
  }).catch(error => {
    if ((hssc || biology) && error.name === "PrismaClientInitializationError") return [];
    throw error;
  });
  const ids = subjects
    .filter((s) => getSubjectMeta(s.name).slug === scope.meta.slug)
    .map((s) => s.id);
  if (!ids.length) return syllabusChapters(scope);
  const chapters = await prisma.topic.findMany({
    where: { syllabusVersion: { subjectId: { in: ids }, isLatest: true, ...(hssc ? { fileUrl: hssc.original } : {}) } },
    select: {
      id: true,
      name: true,
      topicNumber: true,
      syllabusVersion: { select: { subject: { select: { name: true } } } },
    },
  });
  if (!chapters.length) return syllabusChapters(scope);
  const counts = await prisma.$queryRaw<
    { topicId: string; kind: string; count: number }[]
  >(Prisma.sql`
    SELECT n."topicId", n.kind, COUNT(*)::int AS count FROM "StudyNote" n
    JOIN "KnowledgeDocument" d ON d.id=n."sourceDocumentId"
    JOIN "Topic" t ON t.id=n."topicId"
    JOIN "SyllabusVersion" v ON v.id=n."syllabusVersionId" AND v.id=t."syllabusVersionId" AND v.id=d."syllabusVersionId"
    WHERE v."subjectId" IN (${Prisma.join(ids)}) AND ${publishedStudyWhere}
    GROUP BY n."topicId",n.kind`);
  return chapters
    .sort((a, b) =>
      (a.topicNumber || a.name).localeCompare(
        b.topicNumber || b.name,
        undefined,
        { numeric: true },
      ),
    )
    .map((chapter) => ({
      ...chapter,
      kinds: studyKinds.map((kind) => ({
        kind,
        count:
          counts.find((c) => c.topicId === chapter.id && c.kind === kind)
            ?.count || 0,
      })),
    }));
}
