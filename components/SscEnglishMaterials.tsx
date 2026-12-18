import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import EditorialCover from '@/components/EditorialCover';
import { ProvenanceBadge, ProvenanceCallout } from '@/components/ProvenanceBadge';
import StructuredContent from '@/components/StructuredContent';
import SscEnglishQuiz from '@/components/SscEnglishQuiz';
import SscEnglishPastPaper from '@/components/SscEnglishPastPaper';
import { englishAnswerKey, englishBase, englishQuizQuestions, englishResourceGuide, englishSkills, englishSources, englishSyllabusUrl } from '@/lib/sscEnglish';
import { englishAnnualFilter, englishAnnualPaper, type EnglishAnnualFilter } from '@/lib/sscEnglishAnnual';
import { englishPractice, englishWritten, type EnglishQuizSkill, type EnglishRoman } from '@/lib/sscEnglishPractice';
import styles from './MaterialLayout.module.css';

type Section = 'syllabus' | 'model-papers' | 'pastpapers' | 'mcqs' | 'crqs' | 'erqs' | 'resources/other';

const sections: { id: Section; label: string }[] = [
  { id: 'syllabus', label: 'Syllabus' },
  { id: 'model-papers', label: 'Model papers' },
  { id: 'pastpapers', label: 'Past papers' },
  { id: 'mcqs', label: 'MCQs by skill' },
  { id: 'crqs', label: 'Reading CRQs' },
  { id: 'erqs', label: 'Writing ERQs' },
  { id: 'resources/other', label: 'Listening & other resources' },
];

const assessment = `| Section | Tasks | Marks |
| --- | --- | --- |
| Paper I · Listening | Two listening passages with six MCQs each | 12 |
| Paper I · Reading | Two reading passages and one cloze passage, with six MCQs each | 18 |
| Paper II · Reading | Five constructed responses | 20 |
| Paper II · Writing | One letter and one essay selected from the printed choices | 25 |`;

const syllabusPages = {
  IX: { listening: 10, reading: 13, grammar: 22, writing: 19, assessment: 40 },
  X: { listening: 23, reading: 26, grammar: 35, writing: 31, assessment: 42 },
};

const annualLabels: Record<EnglishAnnualFilter, string> = {
  listening: 'Listening',
  reading: 'Reading',
  grammar: 'Cloze',
  crqs: 'Reading responses',
  erqs: 'Writing tasks',
};

export default function SscEnglishMaterials({ roman, section, sourceId, skill, practice }: {
  roman: EnglishRoman;
  section: Section;
  sourceId?: string;
  skill?: string;
  practice?: string;
}) {
  const base = englishBase(roman);
  const bank = englishPractice[roman];
  const pages = syllabusPages[roman];
  const audio = `/materials/ssc/english/listening-practice-${roman.toLowerCase()}.wav`;
  const sources = englishSources(roman);
  const title = sections.find(item => item.id === section)?.label ?? 'English Compulsory';
  const documents = section === 'resources/other'
    ? sources.filter(item => item.kind === 'audio' || item.kind === 'transcript' || item.kind === 'instructions')
    : sources.filter(item => item.model === (section === 'model-papers'));
  const selected = sourceId ? documents.find(item => item.id === sourceId) : undefined;
  if (sourceId && !selected) notFound();
  const selectedKey = selected?.kind === 'key' ? englishAnswerKey(roman, selected.year) : undefined;
  const selectedFilter = englishAnnualFilter(practice);
  const annual = selected && !selected.model && (selected.kind === 'paper-1' || selected.kind === 'paper-2')
    ? englishAnnualPaper(roman, selected.year) : undefined;
  const questionSet = selected?.kind === 'paper-1'
    ? (annual?.mcqs ?? []).filter(item => !selectedFilter || item.skill === selectedFilter) : [];
  const writtenSet = selected?.kind === 'paper-2'
    ? (annual?.written ?? []).filter(item => !selectedFilter || item.type === selectedFilter) : [];
  const annualFilters = selected?.kind === 'paper-1' ? [...new Set(annual?.mcqs.map(item => item.skill))]
    : [...new Set(annual?.written.map(item => item.type))];
  if (selectedFilter && selected && !annualFilters.some(filter => filter === selectedFilter)) notFound();

  const quizSkill = skill && (skill === 'listening' || skill === 'reading' || skill === 'grammar') ? skill : undefined;
  if (skill && !quizSkill) notFound();
  const documentHref = (id: string) => `${base}/${section}?source=${encodeURIComponent(id)}`;
  const practiceHref = (id: string, filter: EnglishAnnualFilter) => `${base}/pastpapers?source=${encodeURIComponent(id)}&practice=${filter}`;
  const skillHref = (id: EnglishQuizSkill) => `${base}/mcqs/chapter-wise/${id}`;
  const subtitle = selected ? `${selected.year} ${selected.model ? 'model · ' : '· '}${selected.label}`
    : quizSkill ? englishSkills[quizSkill] : title;

  return <div className={styles.page}>
    <Breadcrumbs items={[
      { label: 'AKU-EB', href: '/akueb' },
      { label: `Class ${roman}`, href: `/akueb/${roman}` },
      { label: 'English Compulsory', href: base },
      { label: title, active: true },
    ]} />
    <div style={{ margin: '0.5rem 0 0.75rem' }}>
      <ProvenanceBadge
        tier={
          section === 'mcqs' || section === 'crqs' || section === 'erqs'
            ? 'rise-compilation'
            : selected?.kind === 'marking' || selected?.kind === 'key'
              ? 'official-marking'
              : 'official-paper'
        }
        board="AKU-EB"
        classLabel={`Class ${roman}`}
        subject="English Compulsory"
        yearSession={selected?.year}
        paper={selected ? selected.label : title}
        officialHref={selected ? selected.url : undefined}
        officialLinkLabel={selected?.kind === 'audio' ? 'Original Recording' : 'Original Board PDF'}
      />
    </div>
    <h1>Class {roman} English · {subtitle}</h1>
    <nav className={styles.actions} aria-label="English resources">
      {sections.map(item => <Link key={item.id} href={`${base}/${item.id === 'mcqs' ? 'mcqs/chapter-wise' : item.id}`} className={styles.button}
        aria-current={section === item.id ? 'page' : undefined}>{item.label}</Link>)}
    </nav>

    {section === 'syllabus' && <>
      <h2>2025 AKU-EB syllabus</h2>
      <p>First examined in {roman === 'IX' ? '2026 for Class IX' : '2027 for Class X'}.</p>
      <p>Paper I is 60 minutes for 30 marks. Paper II is 120 minutes for 45 marks.</p>
      <StructuredContent text={assessment} />
      <h2>Skill coverage</h2>
      <ul className={styles.list}>
        {(Object.keys(englishSkills) as (keyof typeof englishSkills)[]).map(id => <li key={id}>
          <a className={styles.row} href={`${englishSyllabusUrl}#page=${pages[id]}`} target="_blank" rel="noreferrer">
            <span className={styles.label}>{englishSkills[id]}</span><span className={styles.muted}>PDF p. {pages[id]}</span>
          </a>
        </li>)}
      </ul>
      <a className={styles.button} href={`${englishSyllabusUrl}#page=${pages.assessment}`} target="_blank" rel="noreferrer">Open original syllabus PDF</a>
    </>}

    {(section === 'model-papers' || section === 'pastpapers' || section === 'resources/other') &&
      (selected ? <>
        <div className={styles.actions}>
          {documents.filter(item => item.year === selected.year && item.model === selected.model).map(item =>
            <Link key={item.id} className={styles.button} href={documentHref(item.id)}
              aria-current={item.id === selected.id ? 'page' : undefined}>{item.label}</Link>)}
          <a className={styles.button} href={selected.url} target="_blank" rel="noreferrer">
            {selected.kind === 'audio' ? 'Open original recording' : 'Open original PDF'}
          </a>
        </div>
        {selectedKey ? <section>
          <h2>Digital answer key</h2>
          <StructuredContent text={['| Question | Published key |', '| --- | --- |',
            ...selectedKey.map((answer, index) => `| ${index + 1} | ${answer} |`)].join('\n')} />
        </section> : questionSet.length > 0 || writtenSet.length > 0 ? <>
          <nav className={styles.actions} aria-label="Past-paper sections">
            <Link href={documentHref(selected.id)} className={styles.button} aria-current={!selectedFilter ? 'page' : undefined}>Full paper</Link>
            {annualFilters.map(filter => <Link key={filter} href={practiceHref(selected.id, filter)} className={styles.button}
              aria-current={selectedFilter === filter ? 'page' : undefined}>{annualLabels[filter]}</Link>)}
          </nav>
          <SscEnglishPastPaper key={`${selected.id}-${selectedFilter ?? 'all'}`} title={subtitle} pdf={selected.url}
            audio={documents.find(item => item.year === selected.year && item.kind === 'audio')?.url}
            markingGuide={documents.find(item => item.year === selected.year && item.kind === 'marking')?.url}
            mcqs={questionSet} written={writtenSet} />
        </> : selected.kind === 'audio'
          ? <audio controls preload="none" src={selected.url} aria-label={subtitle} style={{ width: '100%' }} />
          : <iframe className={styles.original} src={selected.url} title={subtitle} />}
      </> : <>
        {section === 'model-papers' && roman === 'X' && <p>The 2020 model illustrates an earlier syllabus. Check the current syllabus for the 2027 exam.</p>}
        {section === 'resources/other' && <div className={styles.actions}>
          <Link className={styles.button} href={skillHref('listening')}>Try listening practice</Link>
          <a className={styles.button} href={englishResourceGuide} target="_blank" rel="noreferrer">Board teaching and learning guide</a>
          <a className={styles.button} href="https://examinationboard.aku.edu/learning-materials" target="_blank" rel="noreferrer">AKU-EB learning materials</a>
        </div>}
        {Array.from(new Set(documents.map(item => item.year))).sort((a, b) => b - a).map(year => <section key={year}>
          <h2>{year}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.9rem', marginTop: '0.65rem' }}>
            {documents.filter(item => item.year === year).map(item => {
              const variant = item.kind === 'marking' || item.kind === 'key'
                ? 'official-marking'
                : item.kind === 'transcript' || item.kind === 'instructions'
                  ? 'rise-pack'
                  : 'official-paper';
              return (
                <Link key={item.id} href={documentHref(item.id)} style={{ textDecoration: 'none', display: 'block', minWidth: 0 }}>
                  <EditorialCover
                    variant={variant}
                    title={`${item.model && section === 'resources/other' ? 'Model · ' : ''}${item.label}`}
                    subtitle={item.kind === 'audio' ? 'Audio Recording' : 'Original Board PDF'}
                    board="AKU-EB"
                    classLabel={`Class ${roman}`}
                    subject="English"
                    year={year}
                  />
                </Link>
              );
            })}
          </div>
        </section>)}
      </>)}

    {section === 'mcqs' && (quizSkill ? <>
      {quizSkill === 'listening' && <section>
        <h2>{bank.listening.title}</h2>
        <audio controls preload="metadata" src={audio} aria-label={bank.listening.title} style={{ width: '100%' }} />
        <details><summary>Read the transcript</summary><p className={styles.digital}>{bank.listening.transcript}</p></details>
      </section>}
      {quizSkill === 'reading' && <section><h2>Reading passage</h2><p className={styles.digital}>{bank.reading}</p></section>}
      <SscEnglishQuiz title={englishSkills[quizSkill]} code={`ENG-${roman}-SKILL-${quizSkill.toUpperCase()}`}
        questions={englishQuizQuestions(roman, quizSkill).map(({ id, questionNumber, questionText, questionType, marks, sourceRegion }) => (
          { id, questionNumber, questionText, questionType, marks, sourceRegion }
        ))}
        stems={bank.mcqs[quizSkill].map(item => item[1])} back={`${base}/mcqs/chapter-wise`}
        audio={quizSkill === 'listening' ? audio : undefined} />
      <h2>Past-paper questions by year</h2>
      <ul className={styles.list}>
        {sources.filter(item => !item.model && item.kind === 'paper-1').map(item => {
          const matches = englishAnnualPaper(roman, item.year).mcqs.filter(question => question.skill === quizSkill);
          if (!matches.length) return null;
          return <li key={item.id}><Link className={styles.row} href={practiceHref(item.id, quizSkill)}>
            <span className={styles.label}>{item.year} · {annualLabels[quizSkill]}</span>
            <span className={styles.muted}>{matches.length} questions</span>
          </Link></li>;
        })}
      </ul>
    </> : <ul className={styles.list}>
      {(['listening', 'reading', 'grammar'] as const).map(id => <li key={id}>
        <Link className={styles.row} href={skillHref(id)}>
          <span className={styles.label}>{englishSkills[id]}</span><span className={styles.muted}>{bank.mcqs[id].length} MCQs</span>
        </Link>
      </li>)}
    </ul>)}

    {(section === 'crqs' || section === 'erqs') && <>
      {section === 'crqs' && <section><h2>Reading passage</h2><p className={styles.digital} style={{ maxWidth: '68ch', fontFamily: "var(--font-booklet-serif, 'Source Serif 4', Georgia, serif)" }}>{bank.reading}</p></section>}
      {englishWritten[roman][section].map((item, index) => <section key={item.title} className={styles.digital} style={{ maxWidth: '68ch', fontFamily: "var(--font-booklet-serif, 'Source Serif 4', Georgia, serif)" }}>
        <h2>Q.{index + 1}. {item.title}</h2>
        <p className={styles.muted}>SLO {item.slo}</p>
        <p>{item.prompt}</p>
        <details><summary style={{ minHeight: '44px', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>View worked response</summary>
          <ProvenanceCallout tier="rise-explanation" style={{ marginTop: '0.5rem' }}>
            {item.answer.split('\n\n').map(block => <p key={block} style={{ whiteSpace: 'pre-line' }}>{block}</p>)}
            <p><strong>Review your answer:</strong> {item.review}</p>
          </ProvenanceCallout>
        </details>
      </section>)}
      <h2>Past-paper prompts by year</h2>
      <ul className={styles.list}>
        {sources.filter(item => !item.model && item.kind === 'paper-2').map(item => {
          const matches = englishAnnualPaper(roman, item.year).written.filter(question => question.type === section);
          if (!matches.length) return null;
          return <li key={item.id}><Link className={styles.row} href={practiceHref(item.id, section)}>
            <span className={styles.label}>{item.year} · {annualLabels[section]}</span>
            <span className={styles.muted}>{matches.length} prompts</span>
          </Link></li>;
        })}
      </ul>
    </>}
    <section
      aria-label="Continue studying"
      style={{
        marginTop: '1.75rem',
        padding: '1rem 1.25rem',
        background: 'var(--card-bg, #ffffff)',
        border: '1px solid var(--border-color, #dce5e1)',
        borderLeft: '4px solid #0b5e4a',
        borderRadius: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
      }}
    >
      <h2 style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#0b5e4a', margin: 0 }}>
        Continue Studying
      </h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
        {section !== 'pastpapers' && <Link href={`${base}/pastpapers`} className={styles.button}>Past papers →</Link>}
        {section !== 'mcqs' && <Link href={`${base}/mcqs/chapter-wise`} className={styles.button}>MCQs by skill →</Link>}
        {section !== 'crqs' && <Link href={`${base}/crqs`} className={styles.button}>Reading CRQs →</Link>}
        {section !== 'erqs' && <Link href={`${base}/erqs`} className={styles.button}>Writing ERQs →</Link>}
        {section !== 'syllabus' && <Link href={`${base}/syllabus`} className={styles.button}>Syllabus →</Link>}
        <Link href={base} className={styles.button}>Class {roman} English Hub →</Link>
      </div>
    </section>
  </div>;
}
