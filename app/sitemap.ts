import type { MetadataRoute } from 'next';
import { SUPPORTED_BOARDS } from '@/lib/boardCatalog';
import { getClassSubjects } from '@/lib/boardHierarchy';
import { getAllStandardPapers } from '@/lib/paperDataService';
import prisma from '@/lib/prisma';
import { publicMaterialWhere } from '@/lib/materialVisibility';
import { withOptionalDbFallback } from '@/lib/db-fallback';
import { canonicalUrl } from '@/lib/seo';

const CLASS_ROMANS = ['IX', 'X', 'XI', 'XII'] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  const add = (
    path: string,
    options: {
      priority: number;
      changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
      lastModified?: Date;
    },
  ) => {
    const url = canonicalUrl(path);
    if (!entries.has(url)) {
      entries.set(url, {
        url,
        lastModified: options.lastModified ?? now,
        changeFrequency: options.changeFrequency,
        priority: options.priority,
      });
    }
  };

  add('/', { priority: 1.0, changeFrequency: 'weekly' });
  add('/privacy', { priority: 0.2, changeFrequency: 'yearly' });
  add('/terms', { priority: 0.2, changeFrequency: 'yearly' });

  for (const board of SUPPORTED_BOARDS) {
    if (board.status !== 'ACTIVE') continue;
    add(`/${board.id}`, { priority: 0.9, changeFrequency: 'weekly' });

    for (const roman of CLASS_ROMANS) {
      add(`/${board.id}/${roman}`, { priority: 0.85, changeFrequency: 'weekly' });

      const classData = await withOptionalDbFallback(
        () => getClassSubjects(board.id, roman),
        null,
      );
      if (!classData) continue;

      for (const subject of classData.subjects) {
        if (!subject.available) continue;
        const base = `/${board.id}/${roman}/${subject.slug}`;
        const isSsc = roman === 'IX' || roman === 'X';
        const hasScienceTheory = ['physics', 'chemistry', 'biology', 'mathematics', 'computer-science'].includes(subject.slug);
        const hasSscCoreTheory = isSsc && ['english-compulsory', 'urdu-compulsory', 'islamiyat', 'pakistan-studies'].includes(subject.slug);
        add(base, { priority: 0.85, changeFrequency: 'weekly' });
        add(`${base}/syllabus`, { priority: 0.8, changeFrequency: 'monthly' });
        add(`${base}/pastpapers`, { priority: 0.8, changeFrequency: 'weekly' });
        add(`${base}/model-papers`, { priority: 0.75, changeFrequency: 'monthly' });
        add(`${base}/mcqs`, { priority: 0.75, changeFrequency: 'weekly' });
        if (hasSscCoreTheory) {
          add(`${base}/crqs`, { priority: 0.75, changeFrequency: 'weekly' });
          add(`${base}/erqs`, { priority: 0.75, changeFrequency: 'weekly' });
        }
        if (hasScienceTheory) {
          add(`${base}/crqs`, { priority: 0.75, changeFrequency: 'weekly' });
          if (subject.slug !== 'mathematics' || isSsc) {
            add(`${base}/erqs`, { priority: 0.75, changeFrequency: 'weekly' });
          }
          if (subject.slug !== 'biology') {
            add(`${base}/numericals`, { priority: 0.75, changeFrequency: 'weekly' });
          }
          add(`${base}/books`, { priority: 0.7, changeFrequency: 'monthly' });
          if (subject.slug !== 'mathematics') {
            add(`${base}/practicals`, { priority: 0.7, changeFrequency: 'monthly' });
          }
          if (isSsc && ['physics', 'computer-science'].includes(subject.slug)) {
            add(`${base}/chapter-notes`, { priority: 0.75, changeFrequency: 'monthly' });
          }
        }
      }
    }
  }

  for (const paper of getAllStandardPapers()) {
    const code = paper.paperCode || paper.id;
    if (!code) continue;
    add(`/past-papers/${encodeURIComponent(code)}`, {
      priority: 0.75,
      changeFrequency: 'monthly',
    });
  }

  const dbPapers = await withOptionalDbFallback(
    () =>
      prisma.pastPaper.findMany({
        where: {
          OR: [{ sourceDocumentId: null }, { sourceDocument: publicMaterialWhere }],
        },
        select: {
          id: true,
          paperCode: true,
          createdAt: true,
        },
        take: 1000,
      }),
    [],
  );

  for (const paper of dbPapers) {
    const code = paper.paperCode || paper.id;
    if (!code) continue;
    add(`/past-papers/${encodeURIComponent(code)}`, {
      priority: 0.7,
      changeFrequency: 'monthly',
      lastModified: paper.createdAt ?? now,
    });
  }

  return Array.from(entries.values());
}
