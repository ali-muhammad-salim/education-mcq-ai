import { notFound } from 'next/navigation';
import SscUrduMaterials from '@/components/SscUrduMaterials';
import { sscUrduRoman } from '@/lib/sscUrdu';
import { studyScope } from '@/services/study/navigation';
export { generateMetadata } from '../page';

export default async function SelectedSyllabus({ params, searchParams }: {
  params: Promise<{ board: string; class: string; subject: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const raw = await params;
  const scope = studyScope(raw.board, raw.class, raw.subject);
  const roman = scope && sscUrduRoman(scope.board.id, scope.classDef.level, scope.meta.slug);
  if (!roman) notFound();
  return <SscUrduMaterials roman={roman} section="syllabus" sourceId={(await searchParams).source} />;
}
