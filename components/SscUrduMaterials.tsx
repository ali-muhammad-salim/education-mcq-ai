import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import EditorialCover from '@/components/EditorialCover';
import { ProvenanceBadge, ProvenanceCallout } from '@/components/ProvenanceBadge';
import SscEnglishPastPaper from '@/components/SscEnglishPastPaper';
import { hasUrduDigitalModel, urduBase, urduPaperText, urduQuestions, urduSkills, urduSources, type UrduRoman, type UrduSkill } from '@/lib/sscUrdu';
import styles from './MaterialLayout.module.css';
import urduStyles from './SscUrduMaterials.module.css';

type Section = 'syllabus' | 'model-papers' | 'pastpapers' | 'mcqs' | 'crqs' | 'erqs' | 'resources/other';
const sections: Record<Section, string> = {
  syllabus: 'Syllabus',
  'model-papers': 'Model papers',
  pastpapers: 'Past papers',
  mcqs: 'MCQs by skill',
  crqs: 'Reading CRQs',
  erqs: 'Writing ERQs',
  'resources/other': 'Listening & other resources',
};
const routes = Object.keys(sections) as Section[];
const skills = Object.keys(urduSkills) as UrduSkill[];

const exercises = {
  IX: {
    passage: 'اسکول کی لائبریری نے جمعہ کو کتابوں کے تبادلے کا دن مقرر کیا۔ ہر طالب علم ایک ایسی کتاب لایا جسے وہ پڑھ چکا تھا۔ زہرہ نے کہانیوں کی کتاب کے بدلے سفرنامہ لیا کیونکہ وہ دوسرے شہروں کے بارے میں جاننا چاہتی تھی۔',
    reading: ['زہرہ نے سفرنامہ کیوں لیا؟', ['وہ دوسرے شہروں کے بارے میں جاننا چاہتی تھی۔', 'وہ کہانیوں کی کتاب خریدنا چاہتی تھی۔', 'اسکول نے صرف سفرنامے قبول کیے۔', 'وہ کتابوں کے تبادلے میں شریک نہیں ہوئی۔'],
      ['اقتباس میں یہ وجہ صاف بیان ہوئی ہے۔', 'زہرہ کتاب کے تبادلے کے لیے آئی تھی۔', 'طلبہ کسی پڑھی ہوئی کتاب کو لا سکتے تھے۔', 'زہرہ نے اپنی کتاب کے بدلے سفرنامہ لیا۔']],
    grammar: ['جملے میں فعل کی نشان دہی کیجیے۔ عائشہ روز اخبار پڑھتی ہے۔', ['پڑھتی ہے', 'روز', 'اخبار', 'عائشہ'],
      ['یہ کام اور اس کے زمانے کو ظاہر کرتا ہے۔', 'روز بتاتا ہے کہ عمل کتنی بار ہوتا ہے۔', 'اخبار اسم ہے اور اس جملے میں مفعول ہے۔', 'عائشہ اسمِ خاص ہے اور اس جملے میں فاعل ہے۔']],
    short: ['کتابوں کے تبادلے کا ایک فائدہ اپنے الفاظ میں لکھیے۔', 'اس تبادلے سے طالب علم نئی کتاب خریدے بغیر کسی اور موضوع پر پڑھ سکتے ہیں۔'],
    long: ['اپنے اسکول کے کتب میلے کی روداد لکھیے۔ آغاز، ایک اہم سرگرمی اور اپنا تاثر شامل کیجیے۔',
      'جمعرات کو ہمارے اسکول کے ہال میں کتب میلہ لگا۔ مجھے سب سے زیادہ کتابوں کے تبادلے کا گوشہ پسند آیا۔ میں اپنی پڑھی ہوئی کہانی دے کر ایک سفرنامہ گھر لے گیا۔ اس سرگرمی نے مجھے دوسرے طلبہ کی پسند بھی جاننے کا موقع دیا۔'],
  },
  X: {
    passage: 'محلے میں بارش کے بعد سڑک پر پانی جمع ہو جاتا تھا۔ پچھلے جمعے کچھ نوجوانوں نے نالی کے منہ سے پلاسٹک کی تھیلیاں نکالیں۔ اگلی بارش میں پانی جلد بہہ گیا۔ انہوں نے طے کیا کہ دکانداروں سے بھی کچرا مقررہ جگہ پر رکھنے کی درخواست کریں گے۔',
    reading: ['نوجوانوں نے دکانداروں سے بات کرنے کا فیصلہ کیوں کیا؟', ['تاکہ کچرا دوبارہ نالی بند نہ کرے۔', 'تاکہ بارش کا پانی دکانوں کے اندر جمع ہو۔', 'تاکہ سڑک پر مزید تھیلیاں رکھی جائیں۔', 'تاکہ نالی کی صفائی کا کام روک دیا جائے۔'],
      ['انہوں نے رکاوٹ دور کی اور آئندہ رکاوٹ سے بچنے کی تدبیر سوچی۔', 'پانی کا جمع ہونا وہ مسئلہ تھا جسے وہ حل کرنا چاہتے تھے۔', 'وہ تھیلیاں سڑک اور نالی سے ہٹا رہے تھے۔', 'دکانداروں سے بات کرنا صفائی جاری رکھنے کی تدبیر تھی۔']],
    grammar: ['کس جملے میں محاورہ درست استعمال ہوا ہے؟', ['مسئلہ حل کرنے کے لیے سب نے کمر کس لی۔', 'اس نے پانی پینے کے لیے کمر کس لی۔', 'مجھے وقت پوچھنے کے لیے کمر کسنی پڑی۔', 'میں نے کمر کس کر گھڑی کی سوئیاں دیکھیں۔'],
      ['کمر کسنا کسی اہم کام کے لیے تیار ہو جانے کے معنی دیتا ہے۔', 'پانی پینے کے لیے خاص جدوجہد کی تیاری مراد نہیں۔', 'محض وقت پوچھنے کے لیے یہ محاورہ موزوں نہیں۔', 'محاورے کا مفہوم گھڑی دیکھنے کی معمولی حرکت سے میل نہیں کھاتا۔']],
    short: ['کس مشاہدے سے معلوم ہوا کہ نالی کی رکاوٹ دور ہو گئی تھی؟', 'تھیلیاں ہٹانے کے بعد اگلی بارش میں پانی جلد بہہ گیا۔'],
    long: ['اس رائے پر تبصرہ کیجیے کہ محلے کی صفائی صرف بلدیہ کی ذمہ داری ہے۔ ایک مثال اور ایک عملی تجویز شامل کیجیے۔',
      'بلدیہ کو نالیوں کی صفائی اور کچرے کی باقاعدہ منتقلی کا انتظام کرنا چاہیے۔ رہائشیوں کا تعاون بھی ضروری ہے۔ اگر دکاندار تھیلیاں راستے پر پھینکیں تو صاف نالی دوبارہ بند ہو سکتی ہے۔ بلدیہ مقررہ جگہ پر ڈبے رکھے اور لوگ ان کا استعمال کریں۔'],
  },
} as const;

export default function SscUrduMaterials({ roman, section, sourceId, skill, practice }: {
  roman: UrduRoman;
  section: Section;
  sourceId?: string;
  skill?: string;
  practice?: string;
}) {
  const base = urduBase(roman);
  const sources = urduSources(roman);
  const currentSkill = skills.find(item => item === skill);
  if (skill && !currentSkill) notFound();
  const documents = sources.filter(item => {
    switch (section) {
      case 'syllabus': return item.kind === 'syllabus';
      case 'model-papers': return item.model;
      case 'pastpapers': return !item.model && !['syllabus', 'book'].includes(item.kind);
      case 'resources/other': return ['book', 'audio', 'transcript', 'instructions'].includes(item.kind);
      default: return false;
    }
  });
  const selected = documents.find(item => item.id === sourceId);
  if (sourceId && !selected) notFound();
  const path = (item: Section) => `${base}/${item === 'mcqs' ? 'mcqs/chapter-wise' : item}`;
  const archiveLink = (id: string) => `${path(section)}?source=${id}`;
  if (selected?.model && practice && !hasUrduDigitalModel(roman, selected)) redirect(archiveLink(selected.id));
  const { mcqs, written } = selected ? urduQuestions(roman, selected) : { mcqs: [], written: [] };
  const filters = [...new Set([...mcqs.map(item => item.skill), ...written.map(item => item.type)])];
  if (practice && !filters.some(filter => filter === practice)) notFound();
  const actionRow = `${styles.actions} ${urduStyles.scrollRow}`;
  const exercise = exercises[roman];
  const multipleChoice = currentSkill === 'reading' ? exercise.reading : currentSkill === 'grammar' ? exercise.grammar : undefined;
  const writtenPractice = section === 'crqs' ? exercise.short : section === 'erqs' ? exercise.long : undefined;
  const practiceLabel = currentSkill ?? (writtenPractice ? section : undefined);
  const groupedYears = [...new Set(documents.map(item => item.year))];

  return <div className={styles.page}>
    <Breadcrumbs items={[
      { label: 'AKU-EB', href: '/akueb' }, { label: `Class ${roman}`, href: `/akueb/${roman}` },
      { label: 'Urdu Compulsory', href: base }, { label: sections[section], active: true },
    ]} />
    <div>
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
          subject="Urdu Compulsory"
          yearSession={selected?.year ?? undefined}
          paper={selected ? selected.label : sections[section]}
          officialHref={selected ? selected.url : undefined}
          officialLinkLabel={selected?.kind === 'audio' ? 'Original Recording' : 'Original Board PDF'}
        />
      </div>
      <h1>Class {roman} Urdu · {currentSkill ? urduSkills[currentSkill] : sections[section]}</h1>
      <nav className={actionRow} aria-label="Urdu resources">
        {routes.map(item => <Link key={item} href={path(item)} className={styles.button}
          aria-current={section === item ? 'page' : undefined}>{sections[item]}</Link>)}
      </nav>
      {selected && <>
        <h2>{selected.year} {selected.model ? 'Model ' : ''}{selected.label}</h2>
        <nav className={actionRow} aria-label="Paper documents">
          {documents.filter(item => item.id !== selected.id && item.year === selected.year && item.model === selected.model)
            .map(item => <Link key={item.id} href={archiveLink(item.id)} className={styles.button}>{item.label}</Link>)}
          <a className={styles.button} href={selected.url} target="_blank" rel="noreferrer">
            {selected.kind === 'audio' ? 'Open original recording' : 'Open original PDF'}</a>
        </nav>
        {filters.length ? <>
          <nav className={actionRow} aria-label="Paper sections">
            <Link className={styles.button} href={archiveLink(selected.id)} aria-current={!practice ? 'page' : undefined}>Full paper</Link>
            {filters.map(filter => <Link className={styles.button} key={filter} href={`${archiveLink(selected.id)}&practice=${filter}`}
              aria-current={practice === filter ? 'page' : undefined}>{filter === 'crqs' || filter === 'erqs' ? sections[filter] : urduSkills[filter]}</Link>)}
          </nav>
          <SscEnglishPastPaper key={selected.id + practice} contentLanguage="ur" title={selected.label} pdf={selected.url}
            audio={sources.find(item => item.year === selected.year && item.kind === 'audio' && item.model === selected.model)?.url}
            listeningPassages={sources.find(item => item.model === selected.model && item.year === selected.year && item.kind === 'transcript')?.url}
            sourceText={urduPaperText(roman, selected)}
            mcqs={mcqs.filter(item => !practice || item.skill === practice)}
            written={written.filter(item => !practice || item.type === practice)} />
        </> : selected.kind === 'audio'
          ? <audio className={urduStyles.audio} controls preload="none" src={selected.url} aria-label={selected.label} />
          : <iframe className={styles.original} src={selected.url} title={selected.label} />}
      </>}
      {!selected && groupedYears.map(year => <section key={year ?? 'other'}>
        {year && <h2>{year}</h2>}
        {section === 'syllabus' && year === 2025 && <p>The 2025 syllabus applies from the 2026 exams for Class IX and the 2027 exams for Class X.</p>}
        <div className={urduStyles.coverGrid}>
          {documents.filter(item => item.year === year).map(item => {
            const isDigital = hasUrduDigitalModel(roman, item) || (!item.model && (item.kind === 'paper-1' || item.kind === 'paper-2'));
            const variant = item.kind === 'marking' || item.kind === 'key'
              ? 'official-marking'
              : item.kind === 'book' || item.kind === 'transcript' || item.kind === 'instructions'
                ? 'rise-pack'
                : 'official-paper';
            return (
              <Link key={item.id} className={urduStyles.coverLink} href={archiveLink(item.id)}>
                <EditorialCover
                  variant={variant}
                  title={`${item.model && section === 'resources/other' ? 'Model · ' : ''}${item.label}`}
                  subtitle={item.kind === 'audio' ? 'Audio Recording' : isDigital ? 'Digital + Original PDF' : 'Original Board PDF'}
                  board="AKU-EB"
                  classLabel={`Class ${roman}`}
                  subject="Urdu"
                  year={year ?? undefined}
                />
              </Link>
            );
          })}
        </div>
      </section>)}
      {section === 'mcqs' && !currentSkill && <ul className={styles.list}>
        {skills.map(item => <li key={item}><Link className={styles.row} href={`${path('mcqs')}/${item}`}>{urduSkills[item]}</Link></li>)}
      </ul>}
      {(multipleChoice || writtenPractice) && <section className={urduStyles.exercise}>
        <h2>Extra practice</h2>
        {(currentSkill === 'reading' || section === 'crqs') && <p lang="ur" dir="rtl">{exercise.passage}</p>}
        {multipleChoice && <>
          <p lang="ur" dir="rtl"><strong>{multipleChoice[0]}</strong></p>
          <ol type="A" lang="ur" dir="rtl">{multipleChoice[1].map(option => <li key={option}>{option}</li>)}</ol>
          <details><summary>Show answer and explanation</summary>
            <ProvenanceCallout tier="rise-explanation" style={{ marginTop: '0.5rem' }}>
              <p>Correct answer: A</p>
              <ol type="A" lang="ur" dir="rtl">{multipleChoice[2].map(reason => <li key={reason}>{reason}</li>)}</ol>
            </ProvenanceCallout>
          </details>
        </>}
        {writtenPractice && <>
          <p lang="ur" dir="rtl"><strong>{writtenPractice[0]}</strong></p>
          <details><summary>Show sample answer</summary>
            <ProvenanceCallout tier="rise-explanation" style={{ marginTop: '0.5rem' }}>
              <p lang="ur" dir="rtl">{writtenPractice[1]}</p>
            </ProvenanceCallout>
          </details>
        </>}
      </section>}
      {practiceLabel && <section>
        <h2>Practice from exam papers</h2>
        <ul className={styles.list}>
          {sources.filter(item => !item.model || hasUrduDigitalModel(roman, item)).map(item => {
            const paper = urduQuestions(roman, item);
            const count = currentSkill ? paper.mcqs.filter(q => q.skill === currentSkill).length
              : paper.written.filter(q => q.type === section).length;
            if (!count) return null;
            return <li key={item.id}><Link className={styles.row} href={`${path(item.model ? 'model-papers' : 'pastpapers')}?source=${item.id}&practice=${practiceLabel}`}>
              <span className={styles.label}>{item.year} · {item.model ? 'Model ' : ''}{item.label}</span>
              <span className={styles.muted}>{count} questions</span>
            </Link></li>;
          })}
        </ul>
      </section>}
      <section className={urduStyles.nextStepStrip} aria-label="Continue studying">
        <h2 className={urduStyles.nextStepHeading}>Continue Studying</h2>
        <div className={urduStyles.nextStepLinks}>
          {section !== 'pastpapers' && <Link href={path('pastpapers')} className={urduStyles.nextStepLink}>Past papers →</Link>}
          {section !== 'mcqs' && <Link href={path('mcqs')} className={urduStyles.nextStepLink}>MCQs by skill →</Link>}
          {section !== 'crqs' && <Link href={path('crqs')} className={urduStyles.nextStepLink}>Reading CRQs →</Link>}
          {section !== 'erqs' && <Link href={path('erqs')} className={urduStyles.nextStepLink}>Writing ERQs →</Link>}
          {section !== 'syllabus' && <Link href={path('syllabus')} className={urduStyles.nextStepLink}>Syllabus →</Link>}
          <Link href={base} className={urduStyles.nextStepLink}>Class {roman} Urdu Hub →</Link>
        </div>
      </section>
    </div>
  </div>;
}
