import Link from 'next/link';
import { hsscComputerScience2023Papers, hsscComputerScience2023Resources } from '@/lib/hsscComputerScience2023';
import PaperViewerClient from '@/components/PaperViewerClient';
import { presentPaperQuestion } from '@/lib/paperPresentation';
import Trail from '@/components/rise/Trail';
import { ProvenanceBadge } from '@/components/ProvenanceBadge';
import { buildPublicMetadata } from '@/lib/seo';
import styles from '@/components/MaterialLayout.module.css';

export function generateMetadata() {
  return buildPublicMetadata({
    title: 'Computer Science XI 2023 E-Marking Notes (AKU-EB)',
    description: 'Official AKU-EB Class XI Computer Science 2023 e-marking response examples and checking comments with Rise Learner worked answers.',
    path: '/resources/computer-science-xi-2023-emarking',
    keywords: ['AKU-EB', 'Computer Science', 'Class XI', '2023', 'E-Marking Notes'],
  });
}

export default function Page() {
  const paper = hsscComputerScience2023Papers[1];
  return (
    <section className={styles.page}>
      <div className="rise-ui" style={{ marginBottom: '0.75rem' }}>
        <Trail
          items={[
            { label: 'AKU-EB', href: '/akueb' },
            { label: 'Class XI', href: '/akueb/XI' },
            { label: 'Computer Science', href: '/akueb/XI/computer-science' },
            { label: '2023 E-Marking Notes' },
          ]}
        />
      </div>
      <div style={{ marginBottom: '0.5rem' }}>
        <ProvenanceBadge
          tier="official-marking"
          board="AKU-EB"
          classLabel="Class XI"
          subject="Computer Science"
          yearSession={2023}
          paper="Paper II E-Marking"
          officialHref={hsscComputerScience2023Resources.papers[3].file}
          officialLinkLabel="Original E-Marking PDF"
        />
      </div>
      <h1>Computer Science XI 2023 e-marking notes</h1>
      <p>
        Official AKU-EB response examples and checking comments accompany typed questions and project-reviewed worked answers. Source errors and assumptions are explained in the answers. Both ERQ alternatives are included.
      </p>
      <PaperViewerClient
        paper={{ ...paper, fileUrl: hsscComputerScience2023Resources.papers[3].file }}
        questions={paper.questions.map(presentPaperQuestion)}
        historical
        hideHeader
        resourceLinks={<Link href="/past-papers/CS-XI-2023-P2">Open Paper II</Link>}
      />
    </section>
  );
}
