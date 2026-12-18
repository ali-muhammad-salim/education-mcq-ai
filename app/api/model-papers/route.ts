import { getAllStandardPapers, getFallbackPaper } from '@/lib/paperDataService';
import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';
import { apiError } from '@/lib/api';
import { withOptionalDbFallback } from '@/lib/db-fallback';

export const dynamic = 'force-dynamic';

const PUBLIC_LIST_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
};

const DEFAULT_PAGE_LIMIT = 20;
const MAX_PAGE_LIMIT = 50;

function parsePositiveInt(raw: string | null, fallback: number, max?: number): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return max ? Math.min(n, max) : n;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const paperCode = searchParams.get('paperCode');
    const classLevel = searchParams.get('class');
    const download = searchParams.get('download'); // 'json', 'csv'
    const includeQuestions =
      download === 'csv' ||
      download === 'json' ||
      searchParams.get('includeQuestions') === '1' ||
      searchParams.get('includeQuestions') === 'true' ||
      Boolean(paperCode);
    const page = parsePositiveInt(searchParams.get('page'), 1);
    const limit = parsePositiveInt(searchParams.get('limit'), DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT);

    const whereClause: Record<string, unknown> = {};
    if (paperCode) {
      whereClause.paperCode = paperCode;
    }

    const papers: any[] = await withOptionalDbFallback<any[]>(
      async () =>
        includeQuestions
          ? await prisma.pastPaper.findMany({
              where: whereClause,
              include: {
                academicClass: true,
                subject: true,
                questions: {
                  orderBy: { questionNumber: 'asc' },
                  include: {
                    slos: {
                      include: {
                        slo: true,
                      },
                    },
                  },
                },
              },
              orderBy: [
                { examYear: 'desc' },
                { paperCode: 'asc' },
              ],
            })
          : await prisma.pastPaper.findMany({
              where: whereClause,
              select: {
                id: true,
                paperCode: true,
                title: true,
                examYear: true,
                examSession: true,
                examType: true,
                fileUrl: true,
                academicClass: { select: { name: true, level: true } },
                subject: { select: { id: true, name: true, code: true } },
                _count: { select: { questions: true } },
              },
              orderBy: [
                { examYear: 'desc' },
                { paperCode: 'asc' },
              ],
            }),
      [],
    );

    for (const entry of getAllStandardPapers()) {
      if (
        !papers.some((p) => p.paperCode === entry.paperCode) &&
        (!paperCode || entry.paperCode === paperCode)
      ) {
        if (includeQuestions) {
          const paper = getFallbackPaper(entry.paperCode);
          if (paper) papers.push(paper);
        } else {
          papers.push({
            id: entry.id,
            paperCode: entry.paperCode,
            title: entry.title,
            examYear: entry.examYear,
            examSession: entry.examSession,
            fileUrl: entry.fileUrl,
            academicClass: entry.academicClass,
            subject: entry.subject,
            _count: entry._count,
          });
        }
      }
    }

    const filteredPapers = papers.filter((p) => {
      if (!classLevel || classLevel === 'all') return true;
      if (['9', '10', '11', '12'].includes(classLevel)) {
        return p.academicClass?.level === Number(classLevel);
      }
      return true;
    });

    // CSV Download
    if (download === 'csv') {
      const rows: string[] = [];
      rows.push('Paper_Code,Paper_Title,Class,Question_Number,Type,Marks,Cognitive_Level,Question_Text,Choices_Or_Parts,Explanation_Or_Rubric');

      filteredPapers.forEach((p) => {
        const pCode = p.paperCode || '';
        const pTitle = `"${String(p.title || '').replace(/"/g, '""')}"`;
        const clsName = `Class ${p.academicClass?.name || p.academicClass?.level || ''}`;

        (p.questions || []).forEach((q: any) => {
          const qNum = `"${String(q.questionNumber).replace(/"/g, '""')}"`;
          const qType = q.questionType;
          const marks = q.marks || 1;
          const cog = q.difficulty || '';
          const qText = `"${String(q.questionText || '').replace(/"/g, '""')}"`;

          let choicesStr = '';
          let explStr = '';

          const src: any = q.sourceRegion || {};
          if (src.choices) {
            choicesStr = Object.entries(src.choices)
              .map(([k, v]) => `${k}: ${v}`)
              .join(' | ');
          }
          if (src.explanation) {
            explStr = src.explanation;
          } else if (src.rubric) {
            explStr = Array.isArray(src.rubric)
              ? src.rubric.map((r: any) => `${r.marks || ''}M: ${r.description || r}`).join('; ')
              : JSON.stringify(src.rubric);
          }

          rows.push([
            pCode,
            pTitle,
            clsName,
            qNum,
            qType,
            marks,
            cog,
            qText,
            `"${choicesStr.replace(/"/g, '""')}"`,
            `"${explStr.replace(/"/g, '""')}"`,
          ].join(','));
        });
      });

      const filename = paperCode
        ? `${paperCode}_questions.csv`
        : `aku_eb_model_papers_questions_${classLevel || 'all'}.csv`;

      return new NextResponse(rows.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
          ...PUBLIC_LIST_CACHE_HEADERS,
        },
      });
    }

    // JSON Download
    if (download === 'json') {
      const filename = paperCode
        ? `${paperCode}_model_paper.json`
        : `aku_eb_model_papers_complete_${classLevel || 'all'}.json`;

      return new NextResponse(JSON.stringify(filteredPapers, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': `attachment; filename="${filename}"`,
          ...PUBLIC_LIST_CACHE_HEADERS,
        },
      });
    }

    const totalPapers = filteredPapers.length;
    const totalPages = Math.max(1, Math.ceil(totalPapers / limit));
    const offset = (page - 1) * limit;
    const pageSlice = filteredPapers.slice(offset, offset + limit).map((p) => {
      if (includeQuestions) return p;
      const questionCount =
        typeof p._count?.questions === 'number'
          ? p._count.questions
          : Array.isArray(p.questions)
            ? p.questions.length
            : 0;
      return {
        id: p.id,
        paperCode: p.paperCode,
        title: p.title,
        examYear: p.examYear,
        examSession: p.examSession ?? null,
        examType: p.examType ?? null,
        fileUrl: p.fileUrl ?? null,
        academicClass: p.academicClass,
        subject: p.subject,
        questionCount,
      };
    });

    return NextResponse.json(
      {
        success: true,
        page,
        limit,
        totalPapers,
        totalPages,
        hasMore: offset + pageSlice.length < totalPapers,
        papers: pageSlice,
      },
      { headers: PUBLIC_LIST_CACHE_HEADERS },
    );
  } catch (error: unknown) {
    return apiError(error);
  }
}
