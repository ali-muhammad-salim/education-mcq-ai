import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import StructuredContent from '@/components/StructuredContent';
import { syllabusDisplayText } from '@/lib/syllabusPresentation';
import { withOptionalDbFallback } from '@/lib/db-fallback';
import { buildPublicMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subjectId: string }>;
}): Promise<Metadata> {
  const { subjectId } = await params;
  const subject = await withOptionalDbFallback(
    () =>
      prisma.subject.findUnique({
        where: { id: subjectId },
        select: {
          name: true,
          academicClass: { select: { name: true, level: true } },
        },
      }),
    null,
  );
  if (!subject) {
    return { title: 'Syllabus Not Found', robots: { index: false, follow: false } };
  }
  return buildPublicMetadata({
    title: `${subject.name} Class ${subject.academicClass.name} Syllabus & SLOs`,
    description: `Browse ${subject.name} (Class ${subject.academicClass.name} / Grade ${subject.academicClass.level}) syllabus topics, subtopics, and Student Learning Outcomes (SLOs) on Rise Learner.`,
    path: `/syllabus/${encodeURIComponent(subjectId)}`,
  });
}

export default async function SubjectSyllabusPage({ params }: { params: Promise<{ subjectId: string }> }) {
  const resolvedParams = await Promise.resolve(params);

  const subject = await withOptionalDbFallback(
    () =>
      prisma.subject.findUnique({
        where: { id: resolvedParams.subjectId },
        include: {
          academicClass: {
            include: { programme: true }
          },
          syllabusVersions: {
            where: { isLatest: true },
            include: {
              topics: {
                orderBy: { topicNumber: 'asc' },
                include: {
                  subtopics: {
                    orderBy: { subtopicNum: 'asc' },
                    include: {
                      slos: {
                        orderBy: { code: 'asc' }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }),
    null,
  );

  if (!subject) {
    notFound();
  }

  const syllabus = subject.syllabusVersions[0];

  return (
    <main>
      <Breadcrumbs
        items={[
          { label: 'AKU-EB' },
          { label: 'Syllabus Tracker', href: '/syllabus' },
          { label: `${subject.name} (Class ${subject.academicClass.name})`, active: true }
        ]}
      />

      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '2rem' }}>
        <Link href="/syllabus" className="btn" style={{ marginRight: '1rem', background: 'transparent', border: '1px solid var(--accent-color)' }}>
          ← Back
        </Link>
        <div>
          <h1 className="mobile-page-title" style={{ margin: 0, textAlign: 'left', fontSize: '2rem' }}>{subject.name}</h1>
          <p style={{ color: '#94a3b8', margin: 0 }}>
            {subject.academicClass.programme.name} • Class {subject.academicClass.name} (Grade {subject.academicClass.level})
          </p>
        </div>
      </div>

      {!syllabus || syllabus.topics.length === 0 ? (
        <div className="card">
          <p style={{ textAlign: 'center', color: '#666', margin: 0 }}>
            No extracted syllabus data found for this subject yet.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {syllabus.topics.map((topic: any) => (
            <div key={topic.id} className="card">
              <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-color)', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                <span style={{ color: 'var(--secondary-color)', marginRight: '0.5rem' }}>{topic.topicNumber}</span>
                {topic.name}
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {topic.subtopics.map((sub: any) => (
                  <div key={sub.id} style={{ paddingLeft: '1rem', borderLeft: '2px solid var(--secondary-color)' }}>
                    <h3 style={{ fontSize: '1.25rem', color: '#444', marginBottom: '0.5rem' }}>
                      <span style={{ color: '#888', marginRight: '0.5rem' }}>{sub.subtopicNum}</span>
                      {sub.name}
                    </h3>

                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {sub.slos.map((slo: any) => {
                        const sloAnchor = slo.code ? `slo-${slo.code}` : `slo-${slo.id}`;
                        return (
                          <li
                            key={slo.id}
                            id={sloAnchor}
                            style={{
                              background: '#f8f9fa',
                              padding: '0.85rem 1.15rem',
                              borderRadius: '8px',
                              fontSize: '0.95rem',
                              display: 'flex',
                              gap: '1rem',
                              alignItems: 'flex-start',
                              border: '1px solid #e9ecef',
                              scrollMarginTop: '110px',
                              transition: 'all 0.25s ease'
                            }}
                          >
                            <span style={{
                              background: 'var(--primary-color, #0b5e4a)',
                              color: '#fff',
                              padding: '3px 10px',
                              borderRadius: '5px',
                              fontSize: '0.82rem',
                              fontWeight: 800,
                              whiteSpace: 'nowrap',
                              letterSpacing: '0.3px'
                            }}>
                              {slo.code || 'SLO'}
                            </span>
                            <div style={{ flexGrow: 1 }}>
                              <div style={{ color: 'var(--text-color)', lineHeight: '1.6', fontSize: '0.95rem' }}>
                                <StructuredContent
                                  text={syllabusDisplayText(
                                    slo.description,
                                    subject.name.trim().toLowerCase() === 'mathematics' ? 'mathematics' : undefined
                                  )}
                                />
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
