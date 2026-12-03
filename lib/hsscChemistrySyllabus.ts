import { normalizeBoardId } from '@/lib/boardCatalog';
import syllabus from '@/data/chemistry/hssc_syllabus_2025.json';

const materials = '/materials/hssc/chemistry/';

export function hsscChemistrySyllabus(board: string, grade: number, subject: string) {
  if (normalizeBoardId(board) !== 'akueb' || subject.toLowerCase() !== 'chemistry' || (grade !== 11 && grade !== 12)) return null;
  const roman = grade === 11 ? 'xi' : 'xii';
  return {
    ...syllabus[grade],
    firstExam: grade === 11 ? 2026 : 2027,
    original: materials + 'chemistry-hssc-syllabus-2025.pdf',
    practical: materials + `chemistry-${roman}-current-practical.pdf`,
    archivedPractical: materials + `chemistry-${roman}-practical-model.pdf`,
    conceptMap: materials + `chemistry-${roman}-concept-map.jpg`,
    guide: materials + 'chemistry-resource-guide.pdf',
    pacing: materials + `chemistry-${roman}-pacing-guide.pdf`,
  };
}
