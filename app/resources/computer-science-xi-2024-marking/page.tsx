import Link from 'next/link';
import DocumentViews from '@/components/DocumentViews';
import StructuredContent from '@/components/StructuredContent';
import Trail from '@/components/rise/Trail';
import { ProvenanceBadge } from '@/components/ProvenanceBadge';
import { buildPublicMetadata } from '@/lib/seo';
import { uniqueQuestions } from '@/lib/uniqueQuestions';
import questions from '@/data/computer-science/hssc_xi_2024_written.json';
import styles from '@/components/MaterialLayout.module.css';

export function generateMetadata() {
  return buildPublicMetadata({
    title: 'Computer Science XI 2024 Marking Guide (Rise Learner)',
    description: 'Independent Rise Learner worked answers and proposed mark allocations for AKU-EB Class XI Computer Science 2024 Paper II.',
    path: '/resources/computer-science-xi-2024-marking',
    keywords: ['AKU-EB', 'Computer Science', 'Class XI', '2024', 'Marking Guide', 'Rise Learner'],
  });
}

export default function Page() {
  return (
    <section className={styles.page}>
      <div className="rise-ui" style={{ marginBottom: '0.75rem' }}>
        <Trail
          items={[
            { label: 'AKU-EB', href: '/akueb' },
            { label: 'Class XI', href: '/akueb/XI' },
            { label: 'Computer Science', href: '/akueb/XI/computer-science' },
            { label: '2024 Marking Guide' },
          ]}
        />
      </div>
      <div style={{ marginBottom: '0.5rem' }}>
        <ProvenanceBadge
          tier="rise-worked"
          board="AKU-EB"
          classLabel="Class XI"
          subject="Computer Science"
          yearSession={2024}
          paper="Paper II Marking Guide"
        />
      </div>
      <h1>Computer Science XI 2024 marking guide</h1>
      <p>
        Project-authored study guidance with worked answers and proposed mark allocations. This guide was created because official e-marking notes were unavailable. It includes both alternatives for Questions 7 and 8.
      </p>
      <DocumentViews
        title="Project-authored marking guide"
        original="/materials/hssc/computer-science/computer-science-xi-2024-project-marking-guide.pdf"
        continuousPdf
        resourceLinks={<Link href="/past-papers/CS-XI-2024-P2">Open Paper II</Link>}
      >
        <div className={styles.digital}>
          {uniqueQuestions(questions).map((q) => (
            <section key={q.number}>
              <h2>
                Question {q.number} · {q.marks} marks
              </h2>
              <StructuredContent text={q.stem} />
              <h3>Worked answer</h3>
              <StructuredContent text={q.answer} />
              <h3>Proposed marking allocation</h3>
              <ul>
                {q.rubric.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DocumentViews>
    </section>
  );
}
