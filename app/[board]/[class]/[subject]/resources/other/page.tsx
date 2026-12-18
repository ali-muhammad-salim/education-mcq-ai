import CoreMaterials, { coreSubject } from '@/components/CoreMaterials';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import MaterialList from '@/components/MaterialList';
import styles from '@/components/MaterialLayout.module.css';
import { physicsIxWorkshop as workshop } from '@/lib/physicsIxWorkshop';
import { mathematicsXResources, mathematicsXSubjectHref } from '@/lib/mathematicsSupplementary';
import { hsscBiologyLearningResources } from '@/lib/hsscBiologyLearningResources';
import { hsscBiologyStudyResources } from '@/lib/hsscBiologyStudyResources';
import { studyScope } from '@/services/study/navigation';
import SscEnglishMaterials from '@/components/SscEnglishMaterials';
import { sscEnglishRoman } from '@/lib/sscEnglish';
import SscUrduMaterials from '@/components/SscUrduMaterials';
import { sscUrduRoman } from '@/lib/sscUrdu';

export default async function Page({ params, searchParams }: {
  params: Promise<{ board: string; class: string; subject: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const scope = await params;
  const resolved = studyScope(scope.board, scope.class, scope.subject);
  const grade = resolved?.classDef.level;
  if (resolved) {
    const core = coreSubject(resolved.board.id, resolved.classDef.level, resolved.meta.slug);
    if (core) return <CoreMaterials subject={core} section="support" />;
    const english = sscEnglishRoman(resolved.board.id, resolved.classDef.level, resolved.meta.slug);
    if (english) return <SscEnglishMaterials roman={english} section="resources/other" sourceId={(await searchParams).source} />;
    const urdu = sscUrduRoman(resolved.board.id, resolved.classDef.level, resolved.meta.slug);
    if (urdu) return <SscUrduMaterials roman={urdu} section="resources/other" sourceId={(await searchParams).source} />;
  }
  if (resolved?.board.id === 'akueb' && resolved.meta.slug === 'biology' && (grade === 11 || grade === 12)) {
    const { roman, base, guideHref, earlierGuide, conceptMap } = hsscBiologyLearningResources(grade);
    const items = [
      { label: 'Teaching & learning resource guide · 2025 syllabus', href: guideHref },
      { label: 'Official concept map', href: conceptMap },
      ...(grade === 11 ? hsscBiologyStudyResources.map(resource => ({ label: resource.title, href: resource.href })) : [
        { label: 'Teaching & learning resource guide · 2022 syllabus', href: earlierGuide },
      ]),
      { label: 'Sample practical paper and notes', href: base + '/practicals' },
    ];
    return <section className={styles.page}>
      <Breadcrumbs items={[
        { label: 'AKU-EB', href: '/akueb' },
        { label: `Class ${roman}`, href: `/akueb/${roman}` },
        { label: 'Biology', href: base },
        { label: 'Other resources', active: true },
      ]} />
      <h1>Biology other resources</h1>
      <MaterialList items={items} />
    </section>;
  }
  const path = '/' + [scope.board, scope.class, scope.subject].join('/');
  const maths = path === mathematicsXSubjectHref;
  if (!maths && path !== workshop.subjectHref) notFound();
  const items = maths ? mathematicsXResources.map(resource => ({ label: resource.title, href: resource.href }))
    : [{ label: workshop.title, href: workshop.href }];

  return <section className={styles.page}>
    <Breadcrumbs items={[
      { label: 'AKU-EB', href: '/akueb' },
      { label: maths ? 'Class X' : 'Class IX', href: maths ? '/akueb/X' : '/akueb/IX' },
      { label: maths ? 'Mathematics' : 'Physics', href: path },
      { label: 'Other resources', active: true },
    ]} />
    <h1>Other resources</h1>
    <MaterialList items={items} />
  </section>;
}
