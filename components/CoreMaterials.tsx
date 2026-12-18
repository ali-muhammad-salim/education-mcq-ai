import Link from 'next/link';
import { notFound } from 'next/navigation';
import CorePractice, { type Paper } from './CorePractice';
import EditorialCover from './EditorialCover';
import { ProvenanceBadge } from './ProvenanceBadge';
import outcomes from '@/data/sscCore/outcomes.json';
import layout from './MaterialLayout.module.css';
import styles from './CoreBooklet.module.css';

import { sources, chapters } from '@/lib/corePapers';
const sections = {
  syllabus: ['Syllabus', 'syllabus'], model: ['Model papers', 'model-papers'], past: ['Past papers', 'pastpapers'],
  mcqs: ['MCQs', 'mcqs/chapter-wise'], crqs: ['CRQs', 'crqs'], erqs: ['ERQs', 'erqs'], support: ['Keys & marking notes', 'resources/other'],
};
const practiceSections = ['mcqs', 'crqs', 'erqs'] as const;

export function coreSubject(board: string, grade: number, slug: string) {
  if (board !== 'akueb' || ![9, 10].includes(grade)) return null;
  if (slug === 'islamiyat') return grade === 9 ? 'iIX' : 'iX';
  if (slug === 'pakistan-studies') return grade === 9 ? 'pIX' : 'pX';
  return null;
}

export default async function CoreMaterials({ subject, section, source, chapter }: {
  subject: keyof typeof sources; section: keyof typeof sections; source?: string; chapter?: string;
}) {
  // Keep upstream URLs in the source data for provenance. PDF.js needs same-origin bytes.
  const loadPapers = async (key: keyof typeof sources): Promise<Paper[]> =>
    ((await sources[key]()).default as Paper[]).map(p => ({
      ...p, url: '/ssc-core/documents/' + p.id + '.pdf',
    }));
  const papers = await loadPapers(subject);

  const roman = subject.slice(1);
  const islam = subject.startsWith('i');
  const subjectName = islam ? 'Islamiyat' : 'Pakistan Studies';
  const base = '/akueb/' + roman + (islam ? '/islamiyat' : '/pakistan-studies');
  const units = chapters[subject].map((title, i) => ({ title, number: i + (roman === 'IX' ? 1 : islam ? 5 : 6) }));
  if (chapter && !units.some(unit => String(unit.number) === chapter)) notFound();
  const label = sections[section][0];
  const list = papers.filter(p => section === 'support' ? ['key', 'notes'].includes(p.kind) : p.kind === section);
  const selected = source && list.find(p => p.id === source && p.questions.length);
  const practice = section === 'mcqs' || section === 'crqs' || section === 'erqs';
  // Preserve original papers and move only the reviewed practice entries.
  let practicePapers = papers;
  if (practice || section === 'syllabus') {
    const other = islam ? (roman === 'IX' ? 'iX' : 'iIX') : (roman === 'IX' ? 'pX' : 'pIX');
    const otherPapers = await loadPapers(other);
    practicePapers = [...papers, ...otherPapers].map(p => ({
      ...p,
      questions: p.questions.filter(q => !q.outOfSyllabus &&
        (q.mappedGrade ?? p.id.split('-')[0].slice(1)) === roman),
    })).filter(p => p.questions.length);
  }
  const provenanceTier = practice
    ? 'rise-compilation'
    : section === 'support'
      ? 'official-marking'
      : 'official-paper';

  const nextLinks = (
    [
      section !== 'past' && { label: 'Past papers', href: `${base}/pastpapers` },
      section !== 'mcqs' && { label: 'Chapter-wise MCQs', href: `${base}/mcqs/chapter-wise` },
      section !== 'crqs' && { label: 'Chapter-wise CRQs', href: `${base}/crqs` },
      section !== 'erqs' && { label: 'Chapter-wise ERQs', href: `${base}/erqs` },
      section !== 'syllabus' && { label: 'Syllabus & SLOs', href: `${base}/syllabus` },
      { label: `${subjectName} ${roman} Hub`, href: base },
    ].filter(Boolean) as Array<{ label: string; href: string }>
  );

  return (
    <main className={layout.page}>
      <Link className={styles.back} href={base}>← Class {roman} {subjectName}</Link>
      <div className={styles.provenanceWrap}>
        <ProvenanceBadge
          tier={provenanceTier}
          board="AKU-EB"
          classLabel={`Class ${roman}`}
          subject={subjectName}
          paper={selected ? `${selected.year} Paper ${selected.part === 1 ? 'I' : 'II'} (${selected.lang})` : label}
          officialHref={selected ? selected.url : undefined}
          officialLinkLabel="Original Board PDF"
        />
      </div>
      <h1>{practice && 'Chapter-wise '}{label}</h1>
      <nav className={styles.strip} aria-label="Study sections">
        {Object.entries(sections).map(([key, [name, path]]) => (
          <Link key={key} aria-current={section === key ? 'page' : undefined} href={base + '/' + path}>
            {name}
          </Link>
        ))}
      </nav>
      {section === 'syllabus' ? (
        <>
          <h2>SSC syllabus · {list[0]?.year}</h2>
          <div className={styles.strip}>
            {list.map(p => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer">{p.lang} PDF ↗</a>
            ))}
          </div>
          {units.map(unit => (
            <details key={unit.number} className={styles.sheet}>
              <summary>{unit.number}. {unit.title}</summary>
              <div className={styles.strip}>
                {practiceSections
                  .filter(mode => practicePapers.some(p => p.questions.some(q => (q.type ?? 'mcqs') === mode && q.units.includes(unit.number))))
                  .map(mode => (
                    <Link key={mode} href={`${base}/${sections[mode][1]}/${unit.number}`}>
                      {sections[mode][0]}
                    </Link>
                  ))}
              </div>
              {Object.entries(outcomes[subject])
                .filter(([code]) => code.startsWith(unit.number + '.'))
                .map(([code, desc]) => (
                  <p key={code}><strong>{code}</strong> {desc}</p>
                ))}
            </details>
          ))}
        </>
      ) : practice ? (
        <CorePractice
          key={base + section + chapter}
          papers={practicePapers.filter(p => p.questions.length && p.part === (section === 'mcqs' ? 1 : 2))}
          units={units}
          mode={section}
          chapter={chapter}
          base={base}
        />
      ) : selected ? (
        <>
          <h2>{selected.year} · Paper {selected.part === 1 ? 'I' : 'II'} · {selected.lang}</h2>
          <div className={styles.strip}>
            <Link href={base + '/' + sections[section][1]}>All {label.toLowerCase()}</Link>
            {papers
              .filter(p => p.year === selected.year && p.kind === section && p.id !== selected.id && p.questions.length > 0)
              .map(p => (
                <Link key={p.id} href={'?source=' + p.id}>
                  Paper {p.part === 1 ? 'I' : 'II'} · {p.lang}
                </Link>
              ))}
            {section === 'past' &&
              papers
                .filter(p => p.year === selected.year && (p.kind === 'key' || p.kind === 'notes'))
                .map(p => (
                  <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                    {p.kind === 'key' ? 'Answer key' : p.lang + ' marking notes'} ↗
                  </a>
                ))}
          </div>
          <CorePractice key={selected.id} papers={[selected]} units={units} mode="paper" base={base} />
        </>
      ) : (
        <>
          {Array.from(new Set(list.map(p => p.year)))
            .sort((a, b) => b - a)
            .map(year => (
              <section key={year} className={styles.sheet}>
                <h2>{year}</h2>
                <div className={styles.coverGrid}>
                  {list
                    .filter(p => p.year === year)
                    .map(p => {
                      const title =
                        p.kind === 'key'
                          ? 'Answer key'
                          : p.kind === 'notes'
                            ? `${p.lang} marking notes`
                            : `Paper ${p.part === 1 ? 'I' : 'II'}`;
                      const variant =
                        p.kind === 'key' || p.kind === 'notes'
                          ? 'official-marking'
                          : 'official-paper';
                      const cover = (
                        <EditorialCover
                          variant={variant}
                          title={`${title} · ${p.lang}`}
                          subtitle={
                            p.questions.length
                              ? `${p.questions.length} digital questions + PDF`
                              : 'Original Board PDF ↗'
                          }
                          board="AKU-EB"
                          classLabel={`Class ${roman}`}
                          subject={subjectName}
                          year={year}
                        />
                      );
                      return p.questions.length ? (
                        <Link key={p.url} href={'?source=' + p.id} className={styles.coverLink}>
                          {cover}
                        </Link>
                      ) : (
                        <a
                          key={p.url}
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className={styles.coverLink}
                        >
                          {cover}
                        </a>
                      );
                    })}
                </div>
              </section>
            ))}
        </>
      )}

      <section className={styles.nextStepStrip} aria-label="Continue studying">
        <h2 className={styles.nextStepHeading}>Continue Studying</h2>
        <div className={styles.nextStepLinks}>
          {nextLinks.map(item => (
            <Link key={item.href} href={item.href} className={styles.nextStepLink}>
              {item.label} →
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
