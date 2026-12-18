import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';
import { apiError } from '@/lib/api';

export const dynamic = 'force-dynamic';

const PUBLIC_CATALOG_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const download = searchParams.get('download'); // 'json', 'csv'
    const classLevel = searchParams.get('class');

    // Fetch all physics syllabus versions with topics, subtopics, and SLOs
    const subjects = await prisma.subject.findMany({
      where: {
        name: { contains: 'Physics', mode: 'insensitive' },
      },
      include: {
        academicClass: true,
        syllabusVersions: {
          include: {
            topics: {
              orderBy: { topicNumber: 'asc' },
              include: {
                subtopics: {
                  orderBy: { subtopicNum: 'asc' },
                  include: {
                    slos: {
                      orderBy: { code: 'asc' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        academicClass: {
          level: 'asc',
        },
      },
    });

    // Filter by class if specified
    const filteredSubjects = subjects.filter(s => {
      if (!classLevel || classLevel === 'all') return true;
      if (['9', '10', '11', '12'].includes(classLevel)) return s.academicClass.level === Number(classLevel);
      return true;
    });

    // Flatten for CSV export if requested
    if (download === 'csv') {
      const rows: string[] = [];
      rows.push('Class,Subject,Topic_Number,Topic_Name,Subtopic_Number,Subtopic_Name,SLO_Code,Cognitive_Level,Is_Practical,Description');

      filteredSubjects.forEach(s => {
        const clsName = `Class ${s.academicClass.name || s.academicClass.level}`;
        const subName = s.name;

        s.syllabusVersions.forEach(v => {
          v.topics.forEach(t => {
            const tNum = t.topicNumber || '';
            const tName = `"${t.name.replace(/"/g, '""')}"`;

            t.subtopics.forEach(sub => {
              const subNum = sub.subtopicNum || '';
              const subNameClean = `"${sub.name.replace(/"/g, '""')}"`;

              sub.slos.forEach(slo => {
                const code = slo.code || '';
                const cog = slo.cognitiveLevel || '';
                const practical = slo.isPractical ? 'YES' : 'NO';
                const desc = `"${slo.description.replace(/"/g, '""')}"`;

                rows.push([clsName, subName, tNum, tName, subNum, subNameClean, code, cog, practical, desc].join(','));
              });
            });
          });
        });
      });

      const filename = classLevel ? `aku_eb_curriculum_slos_class_${classLevel}.csv` : 'aku_eb_curriculum_slos_complete_matrix.csv';
      return new NextResponse(rows.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
          ...PUBLIC_CATALOG_CACHE_HEADERS,
        },
      });
    }

    if (download === 'json') {
      const filename = classLevel ? `aku_eb_curriculum_slos_class_${classLevel}.json` : 'aku_eb_curriculum_slos_complete_matrix.json';
      return new NextResponse(JSON.stringify(filteredSubjects, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': `attachment; filename="${filename}"`,
          ...PUBLIC_CATALOG_CACHE_HEADERS,
        },
      });
    }

    // Default JSON response for UI
    return NextResponse.json(
      {
        success: true,
        subjects: filteredSubjects,
      },
      { headers: PUBLIC_CATALOG_CACHE_HEADERS },
    );
  } catch (error: unknown) {
    return apiError(error);
  }
}
