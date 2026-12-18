import type { Metadata } from "next";
import CoreMaterials, { coreSubject } from '@/components/CoreMaterials';
import { hsscChemistrySyllabus } from '@/lib/hsscChemistrySyllabus';
import SscEnglishMaterials from '@/components/SscEnglishMaterials';
import { sscEnglishRoman } from '@/lib/sscEnglish';
import SscUrduMaterials from '@/components/SscUrduMaterials';
import { sscUrduRoman } from '@/lib/sscUrdu';
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import DocumentViews from "@/components/DocumentViews";
import MaterialList from "@/components/MaterialList";
import { studyScope } from "@/services/study/navigation";
import { subjectMaterials } from "@/services/materials/catalog";
import styles from "@/components/MaterialLayout.module.css";
import {
  breadcrumbJsonLd,
  buildPublicMetadata,
  learningResourceJsonLd,
  serializeJsonLd,
} from "@/lib/seo";
import physicsIX from "@/data/physics/ssc1_exact_syllabus.json";
import physicsX from "@/data/physics/ssc2_exact_syllabus.json";
import csIX from "@/data/computer-science/ssc1_exact_syllabus.json";
import csX from "@/data/computer-science/ssc2_exact_syllabus.json";
import chemIX from "@/data/chemistry/ssc1_exact_syllabus.json";
import chemX from "@/data/chemistry/ssc2_exact_syllabus.json";
import mathIX from "@/data/mathematics/ssc1_exact_syllabus.json";
import mathX from "@/data/mathematics/ssc2_exact_syllabus.json";
import SyllabusClient from "./SyllabusClient";
import {publishedCurriculum} from '@/services/materials/curriculum';
import { isBundledMathematics } from '@/services/materials/mathematicsAvailability';
import { withOptionalDbFallback } from '@/lib/db-fallback';
import { hsscComputerScienceSyllabus, hsscComputerScienceSections } from "@/lib/hsscComputerScienceSyllabus";
import { hsscPhysicsSyllabus } from "@/lib/hsscPhysicsSyllabus";
import { physicsSyllabusSections } from "@/lib/physicsSyllabusSections";
import { hsscBiologySyllabus } from "@/lib/hsscBiologySyllabus";
import { sscBiologySyllabus } from "@/lib/sscBiologySyllabus";
import { sscChemistryIxSections } from "@/lib/sscChemistrySyllabus";
import { hsscMathematicsSyllabus } from "@/lib/hsscMathematicsSyllabus";
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ board: string; class: string; subject: string }>;
}): Promise<Metadata> {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) return {};
  return buildPublicMetadata({
    title: `${scope.board.shortCode} Class ${scope.classDef.level} ${scope.meta.title} Syllabus & SLOs`,
    description: `Explore the ${scope.board.shortCode} ${scope.classDef.name} (${scope.classDef.stageLabel}) ${scope.meta.title} syllabus, Student Learning Outcomes (SLOs), assessment scheme, and original official PDF.`,
    path: `${scope.baseUrl}/syllabus`,
  });
}

export default async function Page({
  params, searchParams,
}: {
  params: Promise<{ board: string; class: string; subject: string }>;
  searchParams?: Promise<{ source?: string }>;
}) {
  const raw = await params,
    scope = studyScope(raw.board, raw.class, raw.subject);
  if (!scope) notFound();
  const core = coreSubject(scope.board.id, scope.classDef.level, scope.meta.slug);
  if (core) return <CoreMaterials subject={core} section="syllabus" />;
  const english = sscEnglishRoman(scope.board.id, scope.classDef.level, scope.meta.slug);
  if (english) return <SscEnglishMaterials roman={english} section="syllabus" />;
  const urdu = sscUrduRoman(scope.board.id, scope.classDef.level, scope.meta.slug);
  if (urdu) return <SscUrduMaterials roman={urdu} section="syllabus" sourceId={(await searchParams)?.source} />;
  const hssc = hsscPhysicsSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  const computerScience = hsscComputerScienceSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  const biology = sscBiologySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  const seniorBiology = hsscBiologySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  const seniorChemistry = hsscChemistrySyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  const seniorMathematics = hsscMathematicsSyllabus(scope.board.id, scope.classDef.level, scope.meta.slug);
  const isMathematics = isBundledMathematics(scope.board.id, scope.classDef.level, scope.meta.slug);
  const compiled = await withOptionalDbFallback(
    publishedCurriculum(scope.board.shortCode, scope.classDef.level, scope.meta.title, seniorBiology?.id),
    null,
  );
  const docs = await withOptionalDbFallback(
    subjectMaterials(raw.board, raw.class, raw.subject, "syllabus"),
    [],
  );
  const isPhysics =
    scope.board.id === "akueb" &&
    scope.meta.slug === "physics" &&
    [9, 10].includes(scope.classDef.level);
  const isComputerScience =
    scope.board.id === "akueb" &&
    scope.meta.slug === "computer-science" &&
    [9, 10].includes(scope.classDef.level);
  const isChemistry =
    scope.board.id === "akueb" &&
    scope.meta.slug === "chemistry" &&
    [9, 10].includes(scope.classDef.level);
  const legacy = isPhysics || isComputerScience || isChemistry || isMathematics;
  const chemistry = isChemistry && scope.classDef.level === 9 ? sscChemistryIxSections : null;

  const defaultOriginalPdf = isComputerScience
    ? `/materials/ssc/computer-science/ssc-${scope.classDef.level === 9 ? '1' : '2'}/computer-science-ssc-full-syllabus-2025.pdf`
    : isChemistry
      ? `/materials/ssc/chemistry/ssc-${scope.classDef.level === 9 ? '1' : '2'}/chemistry-ssc-full-syllabus-2025.pdf`
      : isMathematics
        ? `/materials/ssc/mathematics/ssc-${scope.classDef.level === 9 ? '1' : '2'}/mathematics-science-group-ssc-syllabus-2025.pdf`
        : `/materials/ssc/physics/ssc-${scope.classDef.level === 9 ? '1' : '2'}/physics-ssc-full-syllabus-2025.pdf`;

  const dedicatedOriginalPdf = isComputerScience
    ? (scope.classDef.level === 9
      ? '/materials/ssc/computer-science/ssc-1/computer-science-ssc-i-syllabus-grade-9-dedicated.pdf'
      : '/materials/ssc/computer-science/ssc-2/computer-science-ssc-ii-syllabus-grade-10-dedicated.pdf')
    : isChemistry
      ? (scope.classDef.level === 9
        ? sscChemistryIxSections.original
        : '/materials/ssc/chemistry/ssc-2/chemistry-ssc-ii-syllabus-grade-10-dedicated.pdf')
      : isMathematics
        ? `/materials/ssc/mathematics/ssc-${scope.classDef.level === 9 ? '1' : '2'}/mathematics-science-group-ssc-syllabus-2025.pdf`
        : (scope.classDef.level === 9
          ? '/materials/ssc/physics/ssc-1/physics-ssc-i-syllabus-grade-9-dedicated.pdf'
          : '/materials/ssc/physics/ssc-2/physics-ssc-ii-syllabus-grade-10-dedicated.pdf');

  const originalPdf = seniorChemistry?.original ?? seniorMathematics?.original ?? compiled?.original ?? (legacy ? dedicatedOriginalPdf : (biology?.original ?? seniorBiology?.original ?? computerScience?.original ?? hssc?.original ?? defaultOriginalPdf));

  const defaultUnits = isComputerScience
    ? (scope.classDef.level === 9 ? csIX : csX)
    : isChemistry
      ? (scope.classDef.level === 9 ? chemIX : chemX)
      : isMathematics
        ? (scope.classDef.level === 9 ? mathIX : mathX)
        : (scope.classDef.level === 9 ? physicsIX : physicsX);


  const syllabusPath = `${scope.baseUrl}/syllabus`;
  const jsonLd = [
    breadcrumbJsonLd([
      { name: scope.board.shortCode, path: `/${scope.board.id}` },
      { name: scope.classDef.name, path: `/${scope.board.id}/${scope.classDef.roman}` },
      { name: scope.meta.title, path: scope.baseUrl },
      { name: "Syllabus", path: syllabusPath },
    ]),
    learningResourceJsonLd({
      name: `${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title} Syllabus & SLOs`,
      description: `Student Learning Outcomes (SLOs) and curriculum topics for ${scope.board.shortCode} ${scope.classDef.name} ${scope.meta.title}.`,
      path: syllabusPath,
      learningResourceType: "Syllabus",
      educationalLevel: `${scope.classDef.stageLabel} (Class ${scope.classDef.level})`,
      about: `${scope.board.shortCode} ${scope.meta.title} Syllabus`,
    }),
  ];

  return (
    <section className={styles.page} style={{maxWidth:1280}}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <Breadcrumbs
        items={[
          { label: scope.board.name, href: "/" + scope.board.id },
          {
            label: scope.classDef.name,
            href: "/" + scope.board.id + "/" + scope.classDef.roman,
          },
          { label: scope.meta.title, href: scope.baseUrl },
          { label: "Syllabus", active: true },
        ]}
      />
      {docs.length > 0 && (
        <MaterialList
          items={docs.map((d) => ({
            label: d.metadata.title || "Syllabus",
            href: "/materials/" + d.id,
          }))}
        />
      )}{" "}
      {hssc || biology || seniorBiology || seniorMathematics || seniorChemistry || computerScience || legacy || compiled ? (
        <DocumentViews
          title={scope.meta.title+" syllabus"}
          original={originalPdf}
          continuousPdf
        >
          <SyllabusClient board={scope.board} classDef={scope.classDef} meta={scope.meta} baseUrl={scope.baseUrl}
            originalUrl={originalPdf}
            units={seniorChemistry?.units ?? seniorMathematics?.units ?? compiled?.units ?? biology?.units ?? seniorBiology?.units ?? computerScience?.units ?? hssc?.units ?? defaultUnits}
            chemistryAssessment={seniorChemistry}
            mathematicsAssessment={seniorMathematics ? { firstExam: seniorMathematics.firstExam, page: seniorMathematics.assessmentPage } : undefined}
            computerScienceSections={hsscComputerScienceSections(scope.board.id, scope.classDef.level, scope.meta.slug)}
            seniorBiologySections={seniorBiology && (!compiled || compiled.id === seniorBiology.id) ? seniorBiology : null}
            biologySections={compiled ? null : biology}
            chemistrySections={chemistry && (!compiled || compiled.original === chemistry.original) ? chemistry : null}
            physicsSections={!compiled ? physicsSyllabusSections(scope.board.id, scope.classDef.level, scope.meta.slug) : null}
          />
        </DocumentViews>
      ) : (
        !docs.length && <p className={styles.muted}>Coming soon</p>
      )}
    </section>
  );
}
