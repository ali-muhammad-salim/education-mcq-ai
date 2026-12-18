import { hsscChemistryChapterTheory } from '@/lib/hsscChemistryPapers';
import React from 'react';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import { normalizeBoardId, normalizeClassRoman, CLASS_DEFINITIONS, SUPPORTED_BOARDS } from '@/lib/boardCatalog';
import { getSubjectMeta } from '@/lib/subjectMetadata';
import ContentUnavailable from '@/components/ContentUnavailable';
import ChapterTheoryUnitClient from '@/components/ChapterTheoryUnitClient';
import type { TheorySectionMode } from '@/components/ChapterTheoryPracticeClient';
import { physicsChapterBank } from '@/lib/physicsChapterBank';
import { sscComputerScienceTheory } from '@/lib/sscComputerScienceTheory';
import { hsscMathematicsChapterTheory } from '@/lib/hsscMathematicsAnnual';
import { hsscBiologyChapterTheory } from '@/lib/hsscBiologyChapterQuestions';
import { mappedChapterGroups, mappedTheoryUnits } from '@/services/materials/practice';
import CoreMaterials, { coreSubject } from '@/components/CoreMaterials';

interface PageProps {
  params: Promise<{ board: string; class: string; subject: string; unit: string }>;
  mode: Exclude<TheorySectionMode, 'notes'>;
}

const MODE_LABELS: Record<Exclude<TheorySectionMode, 'notes'>, string> = {
  crqs: 'Chapter-wise CRQs',
  erqs: 'Chapter-wise ERQs',
  numericals: 'Chapter-wise Numericals',
};

export default async function ChapterTheoryUnitPage({ params, mode }: PageProps) {
  const { board: rawBoard, class: rawClass, subject: rawSubject, unit: rawUnit } = await params;
  const boardId = normalizeBoardId(rawBoard);
  const classRoman = normalizeClassRoman(rawClass);
  if (!classRoman) notFound();

  const board = SUPPORTED_BOARDS.find(b => b.id === boardId);
  if (!board) notFound();

  const classDef = CLASS_DEFINITIONS[classRoman];
  const meta = getSubjectMeta(rawSubject);
  const core = coreSubject(board.id, classDef.level, meta.slug);
  if (core && (mode === 'crqs' || mode === 'erqs')) {
    return <CoreMaterials subject={core} section={mode} chapter={rawUnit} />;
  }
  const baseUrl = `/${board.id}/${classRoman}/${meta.slug}`;

  const seniorBiology = mode === 'numericals' ? null : hsscBiologyChapterTheory(boardId, classDef.level, meta.slug);
  const seniorChemistry = hsscChemistryChapterTheory(boardId, classDef.level, meta.slug);
  const seniorMathematics = mode === 'crqs' || mode === 'numericals' ? hsscMathematicsChapterTheory(boardId, classDef.level, meta.slug) : null;
  const isSupportedSubject = seniorBiology || seniorMathematics || seniorChemistry || (board.id === 'akueb' && ['IX', 'X'].includes(classRoman) && ['physics', 'computer-science', 'mathematics', 'chemistry', 'biology'].includes(meta.slug));
  if (!isSupportedSubject) {
    return <ContentUnavailable title={`${classDef.name} ${meta.title} ${MODE_LABELS[mode]}`} />;
  }

  const [units, mathematicsGroups] = await Promise.all([
    seniorBiology ?? seniorMathematics ?? seniorChemistry ?? (['mathematics', 'chemistry', 'biology'].includes(meta.slug)
      ? mappedTheoryUnits(board.shortCode, classDef.level, meta.title)
      : meta.slug === 'computer-science'
        ? sscComputerScienceTheory(classRoman === 'IX' ? 9 : 10)
        : (physicsChapterBank as any)[classRoman === 'IX' ? '9' : '10'] || []),
    meta.slug === 'mathematics' && !seniorMathematics ? mappedChapterGroups(board.shortCode, classDef.level, meta.title) : undefined,
  ]);
  const unitMatch = /^(\d+)/.exec(rawUnit);
  const unitNumber = unitMatch ? Number(unitMatch[1]) : NaN;
  const unit = units.find((u: any) => u.unitNumber === unitNumber);
  if (!unit) notFound();

  const chapterLabel = `Unit ${unit.unitNumber}: ${unit.name}`;

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '1rem 1rem 0 1rem' }}>
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: board.name, href: `/${board.id}` },
          { label: `${classDef.name} (${classDef.stageLabel})`, href: `/${board.id}/${classRoman}` },
          { label: meta.title, href: baseUrl },
          { label: MODE_LABELS[mode], href: `${baseUrl}/${mode}` },
          { label: chapterLabel, active: true },
        ]}
      />
      <ChapterTheoryUnitClient
        board={board}
        classDef={classDef}
        meta={meta}
        baseUrl={baseUrl}
        mode={mode}
        unit={unit}
        paperQuestionsOnly={Boolean(seniorBiology || seniorChemistry || seniorMathematics)}
        hasChapterMcqs={seniorMathematics ? undefined : mathematicsGroups?.some(group => group.questions[0]?.unitNumber === unitNumber)}
      />
    </div>
  );
}
