'use client';

import PaperViewSwitch from './PaperViewSwitch';
import PaperPdfPanel from './PaperPdfPanel';
import practice from './Practice.module.css';
import { ProvenanceCallout } from './ProvenanceBadge';
import PracticeHud from './PracticeHud';
import { Award, Eye, Pencil, CheckCircle2, XCircle } from 'lucide-react';
import TakeQuizModal from './TakeQuizModal';
import { useState } from 'react';
import Link from 'next/link';
import QuestionDiagram from './QuestionDiagram';
import { quizChoice, answers, quizText, groupCoreQuestions, type Paper, type Question, type Block } from '@/lib/coreQuiz';
export type { Paper } from '@/lib/coreQuiz';
import styles from './CoreMaterials.module.css';

const practicePageSize = 30;
function originalBase(base: string, paper: Paper) {
  const grade = /^[ip](IX|X)-/.exec(paper.id)?.[1];
  return grade ? base.replace(/^\/akueb\/(IX|X)\//, '/akueb/' + grade + '/') : base;
}
const paperLink = (base: string, paper: Paper, n: number) =>
  `${originalBase(base,paper)}/${paper.kind === 'model' ? 'model-papers' : 'pastpapers'}?source=${paper.id}#q${n}`;

function Blocks({items,underline,rtl=false}:{items:Block[];underline?:string;rtl?:boolean}) {
  return <>{items.map((block,i) => {
    if (typeof block==='string') return block.startsWith('/ssc-core/') ?
      <div className={styles.figure} key={i}><QuestionDiagram src={block} alt="Original paper excerpt" /></div> :
      <p key={i} dir="auto">{underline && block.includes(underline) ? <>{block.slice(0,block.indexOf(underline))}<u>{underline}</u>{block.slice(block.indexOf(underline)+underline.length)}</> : block}</p>;
    const header = block[0][0] !== 'A';
    return <div className={styles.scroll} role="region" aria-label="Question table" tabIndex={0} key={i}>
      <table dir={rtl?'rtl':undefined}>{header && <thead><tr>{block[0].map((cell,j)=><th scope="col" key={j}>{cell}</th>)}</tr></thead>}
        <tbody>{block.slice(header?1:0).map((row,j)=><tr key={j}>{row.map((cell,k)=> k===0 ?
          <th scope="row" key={k}>{cell}</th>:<td key={k}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>;
  })}</>;
}

type AnswerMode = 'read' | 'key' | 'practice';
function Choices({q,lang,base,control,pick,onPick}:{
  control:AnswerMode;q:Question;lang:string;base:string;pick:string;onPick:(letter:string)=>void;
}) {
  const setPick=(letter:string)=>{if(!pick) onPick(letter)};
  const source = q.answerSource;
  const accepted = q.key ? [q.key] : q.acceptedAnswers;
  const sourceBase = source?.grade ? base.replace(/^\/akueb\/(IX|X)\//, '/akueb/' + source.grade + '/') : base;
  return <>
    <div className={control==='practice'?practice.options:styles.grid}>{q.parts.slice(1).map((part,i)=>{
      const content=q.tableOptions && !part.length ? [quizChoice(q,i)] : part;
      const letter='ABCD'[i];
      if(control==='key' && accepted?.length && !accepted.includes(letter)) return null;
      if(control!=='practice') return <div key={letter} className={styles.staticOption}>
        <strong>{letter}.</strong><div lang={lang==='Urdu'?'ur':undefined}><Blocks items={content} rtl={lang==='Urdu'}/></div>
      </div>;
      const right=!!pick && accepted?.includes(letter);
      const wrong=!!accepted?.length && pick===letter && !right;
      return <div key={letter} style={{minWidth:0}}>
        <div className={[practice.option,right?practice.correct:wrong?practice.wrong:''].join(' ')}
          aria-disabled={!!pick} aria-pressed={pick===letter} role="button" tabIndex={0}
          onClick={e=>{if (!(e.target as Element).closest('button,dialog')) setPick(letter)}}
          onKeyDown={e=>{if(e.target===e.currentTarget && (e.key==='Enter'||e.key===' ')){e.preventDefault();setPick(letter)}}}>
          <strong className={practice.key}>{letter}.</strong>
          <div className={practice.text} lang={lang==='Urdu'?'ur':undefined}><Blocks items={content} rtl={lang==='Urdu'}/></div>
          {right && <CheckCircle2 className={practice.mark} size={16} color="#16a34a" aria-label="Correct"/>}
          {wrong && <XCircle className={practice.mark} size={16} color="#dc2626" aria-label="Incorrect"/>}
        </div>
      </div>;
    })}</div>
    {control==="key" && !accepted?.length && <p>Unscored question</p>}
    {control==="practice" && pick && <div role="status" className={accepted?.length ? [practice.feedback,accepted.includes(pick)?practice.feedbackCorrect:practice.feedbackWrong].join(' ') : styles.feedback}>
      {accepted ? (accepted.includes(pick) ? 'Correct.' : accepted.length === 1 ? `The answer is ${accepted[0]}.` : `Accepted answers are ${accepted.join(' and ')}.`) : `Your choice is ${pick}. This question is unscored.`}
      {q.explanations && <p dir="auto">{q.explanations['ABCD'.indexOf(pick)]}</p>}
    </div>}
    {q.reviewNote && (accepted || !q.explanations) && <details><summary>Review note</summary>
      <p>{q.reviewNote}</p>
      {q.reference && <a href={q.reference} target="_blank" rel="noreferrer">Reference ↗</a>}
    </details>}
    {(accepted || q.explanations) && <details className={styles.solution}><summary><Eye size={16} aria-hidden="true"/><span>{accepted ? 'View Solution & Key' : 'View option explanations'}</span><span>Hide Solution</span></summary><ProvenanceCallout tier={q.editorial ? 'rise-worked' : 'rise-explanation'}>
      {accepted ? <p>{accepted.length === 1 ? 'Answer' : 'Accepted answers'} <strong>{accepted.join(' and ')}</strong> · {q.editorial ? 'Worked answer' : source ? <Link href={sourceBase+(source.kind==='model'?'/model-papers':'/pastpapers')+'?source='+source.paper+'#q'+source.n}>Matched to {source.grade && 'Class ' + source.grade + ' · '}{source.year} {source.translated && 'English paper · '}Q{source.n}</Link> : 'Published key'}</p> : <p>Unscored. {q.reviewNote}</p>}
      {q.reason && <p>{q.reason}</p>}
      {q.reference && <a href={q.reference} target="_blank" rel="noreferrer">Reference ↗</a>}
      {q.explanations?.map((reason,i)=><p key={i}><b>{'ABCD'[i]}.</b> <span dir="auto" lang={lang==='Urdu'?'ur':undefined}>{reason}</span></p>)}
    </ProvenanceCallout></details>}
  </>;
}

export default function CorePractice({papers,units,mode,chapter,base}:{
  papers:Paper[]; units:{number:number;title:string}[]; mode:string; chapter?:string; base:string;
}) {
  const full=mode==='paper';
  const [picks,setPicks]=useState<Record<string,string>>({});
  const [control,setControl]=useState<AnswerMode>('read');
  const [pdf,setPdf]=useState(false);
  const [quizOpen,setQuizOpen]=useState(false);
  const [unit,setUnit]=useState(units.some(u=>String(u.number)===chapter)?chapter!:'');
  const [slo,setSlo]=useState('');
  const [source,setSource]=useState('');
  const [medium,setMedium]=useState('English');
  const [limit,setLimit]=useState(practicePageSize);
  const languages=Array.from(new Set(papers.map(p=>p.lang)));
  const inChapter = (q: Question) => !q.outOfSyllabus && (q.type ?? 'mcqs') === mode && (!unit || q.units.includes(Number(unit)));
  const selectedPapers=full ? papers : papers.filter(p=>p.lang===medium && p.questions.some(inChapter));
  const entries=selectedPapers.filter(p=>!source || p.id===source)
    .flatMap(p=>p.questions.filter(q=>full || inChapter(q)).map(q=>({p,q})));
  const sortCodes = (codes: (string | null | undefined)[]) => [...new Set(codes.filter((code): code is string => Boolean(code)))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  const slos=sortCodes(entries.flatMap(({q})=>[q.slo,...(q.additionalSlos ?? [])]));
  const paperSlos=[...new Set(entries.flatMap(({p,q})=>q.paperSlo ? [`${p.year}:${q.paperSlo}`] : []))]
    .sort((a,b)=>b.localeCompare(a,'en',{numeric:true}));
  const visible=groupCoreQuestions(entries,full,slo);
  const documentPaper=full ? papers[0] : selectedPapers.find(p=>p.id===source);
  const quiz=visible.flatMap(([entry])=>entry.p.part===1 && answers(entry.q).length ? [entry] : []);
  const answered=quiz.filter(({p,q})=>picks[p.id+'-'+q.n]);
  const correct=answered.filter(({p,q})=>answers(q).includes(picks[p.id+'-'+q.n])).length;
  const [, ,grade,subject]=base.split('/');
  const subjectName=subject==='islamiyat'?'Islamiyat':'Pakistan Studies';
  const quizTitle=full ? grade+' '+subjectName+' · '+papers[0].year+' Paper I · '+papers[0].lang :
    grade+' '+subjectName+' · '+(units.find(u=>String(u.number)===unit)?.title ?? 'All chapters')+' · '+medium;
  const quizCode=['SSC',subject[0]+grade,full?'paper':unit||'all',documentPaper?.id||'all',full?papers[0].lang:medium,slo||'all'].join('~');
  function resetFilters() {
    setPdf(false);
    setSlo('');
    setLimit(practicePageSize);
  }
  return <>
    {!full && <div className={styles.filters}>
      {languages.length>1 && <select aria-label="Paper language" value={medium} onChange={e=>{setMedium(e.target.value);setSource('');resetFilters()}}>
        {languages.map(language=><option key={language}>{language}</option>)}
      </select>}
      <select aria-label="Chapter" value={unit} onChange={e=>{setUnit(e.target.value);setSource('');resetFilters()}}>
        <option value="">All chapters</option>{units.map(u=><option key={u.number} value={u.number}>{u.number}. {u.title}</option>)}
      </select>
      <select aria-label="Paper" value={source} onChange={e=>{setSource(e.target.value);resetFilters()}}>
        <option value="">All papers</option>{selectedPapers.map(p=><option key={p.id} value={p.id}>{p.id.split('-')[0].slice(1)} · {p.year} {p.kind==='model'?'model':'annual'}</option>)}
      </select>
      {(slos.length>0 || paperSlos.length>0) && <select aria-label="SLO" value={slo} onChange={e=>{setSlo(e.target.value);setLimit(practicePageSize)}}>
        <option value="">All SLOs</option>
        {slos.length>0 && <optgroup label="Listed syllabus">{slos.map(s=><option key={s}>{s}</option>)}</optgroup>}
        {paperSlos.length>0 && <optgroup label="Earlier paper codes">{paperSlos.map(s=>{
          const [year,code] = s.split(':');
          return <option key={s} value={`paper:${s}`}>{code} · {year} paper</option>;
        })}</optgroup>}
      </select>}
    </div>}
    {documentPaper && <PaperViewSwitch digitalLabel="Digital Paper" pdfAvailable={!!documentPaper.url}
      showOriginal={pdf} onShowOriginal={()=>setPdf(true)} onShowDigital={()=>setPdf(false)}/>}
    {pdf && documentPaper ? <PaperPdfPanel url={documentPaper.url}
      title={`${subjectName} ${documentPaper.id.split('-')[0].slice(1)} · ${documentPaper.year} · Paper ${documentPaper.part===1?'I':'II'} · ${documentPaper.lang}`}/> : <>
    {(full ? papers[0].part===1 : mode==='mcqs') && <div data-paper-actions className={styles.controls} role="group" aria-label="MCQ practice controls">
      <button data-paper-action="answers" aria-pressed={control==='key'} onClick={()=>setControl(control==='key'?'read':'key')}>
        <span data-paper-icon aria-hidden="true">{control==='key'?'🟢':'⚪'}</span>
        <span data-paper-label="full">{control==='key'?'Hide correct answers':'Show correct answer only'}</span>
        <span data-paper-label="short">{control==='key'?'Hide answers':'Show answers'}</span>
      </button>
      <button data-paper-action="practice" aria-pressed={control==='practice'} onClick={()=>setControl(control==='practice'?'read':'practice')}>
        <Pencil data-paper-icon size={16}/>
        <span data-paper-label="full">{control==='practice'?'Practice Mode (Active)':'Practice & Select Options'}</span>
        <span data-paper-label="short">{control==='practice'?'Practice on':'Practice'}</span>
      </button>
      <button data-paper-action="quiz" className={styles.quizStart} disabled={!quiz.length} onClick={()=>setQuizOpen(true)}>
        <Award size={18}/>Take A Quiz
      </button>
      {quizOpen && <TakeQuizModal isOpen onClose={()=>setQuizOpen(false)}
        paperTitle={quizTitle} paperCode={quizCode}
        questions={quiz.map(({p,q},index)=>{
          const keys=answers(q);
          return {
            id:p.id+'-q'+q.n,questionNumber:String(full?q.n:index+1),
            questionText:quizText(q.parts[0],q.underline),questionType:'MCQ_SINGLE',marks:1,
            topics:q.units.map(n=>({topic:{name:units.find(u=>u.number===n)?.title ?? 'Unit '+n,topicNumber:String(n)}})),
            slos:q.slo?[{slo:{code:q.slo,description:q.slo}}]:[],
            sourceRegion:{
              choices:Object.fromEntries(q.parts.slice(1).map((_,i)=>['ABCD'[i],quizChoice(q,i)])),
              correct_answer:keys[0],accepted_options:keys,score_accepted_options:keys.length>1,
              explanation:q.reason || q.explanations?.[keys[0].charCodeAt(0)-65],
              option_feedback:q.explanations?.map((reason,i)=>({key:'ABCD'[i],reason})),
            },
          };
        })}/>}
    </div>}
    {full && <p className={styles.meta}>Digital transcription · Refer to the original PDF for exact wording and formatting.</p>}
    <p>{visible.length} {visible.length===1?'question':'questions'}{!full && ' · Repeated items combined'}</p>
    <section className={styles.sheet} aria-label="Digital questions">
    {visible.length>0 && <header>{full ? (papers[0].year+' · Paper '+(papers[0].part===1?'I':'II')+' · '+papers[0].lang) : 'Chapter-wise practice'}
      <strong>{(full ? papers[0].part===1 : mode==='mcqs') ? 'Multiple Choice Questions' : full ? 'Written Questions' : mode==='crqs' ? 'Constructed Response Questions' : 'Extended Response Questions'}</strong>
    </header>}
    {visible.slice(0,full ? visible.length : limit).map(([{p,q},...repeats],index)=><article className={styles.question} id={full ? "q"+q.n : undefined} key={p.id+'-'+q.n}>
      <strong>Q.{full?q.n:index+1}.</strong>
      <div className={styles.stem} lang={p.lang==='Urdu'?'ur':undefined}><Blocks items={q.parts[0]} underline={q.underline} rtl={p.lang==='Urdu'}/></div>
      <div className={styles.meta}>
        {!full && <Link href={paperLink(base,p,q.n)}>{p.year} {p.kind==='model'?'model':'annual'} · Q{q.n}</Link>}
        {q.mappedGrade && full && <span>Current syllabus · Class {q.mappedGrade}</span>}
        {q.outOfSyllabus ? <strong title={q.outOfSyllabus}>Out of syllabus</strong> : q.units.map(n=><span key={n}>{units.find(u=>u.number===n)?.title ?? `Unit ${n}`}</span>)}
        {q.slo && <span>{q.mapped ? 'Mapped' : `${p.year} paper`} SLO {q.slo}</span>}
        {q.additionalSlos?.map(code => <span key={code}>{q.mapped ? 'Mapped' : `${p.year} paper`} SLO {code}</span>)}
        {q.paperSlo && q.paperSlo !== q.slo && <span>{p.year} paper SLO {q.paperSlo}</span>}
      </div>
      {repeats.length>0 && <details><summary>Other paper occurrences ({repeats.length})</summary>
        <ul>{repeats.map(({p,q})=><li key={p.id+'-'+q.n}><Link href={paperLink(base,p,q.n)}>{p.year} {p.kind==='model'?'model':'annual'} · Q{q.n}</Link></li>)}</ul>
      </details>}
      {p.part===1 && <Choices control={control} pick={picks[p.id+'-'+q.n]??''}
        onPick={letter=>setPicks(prev=>({...prev,[p.id+'-'+q.n]:letter}))} q={q} lang={p.lang} base={originalBase(base,p)}/>}
    </article>)}
      {control==='practice' && quiz.length>0 && <div data-paper-summary role="status" className={styles.summary}>
        <strong>Answered {answered.length} of {quiz.length} · {correct} correct</strong>
        <button type="button" onClick={()=>setPicks({})}>Reset practice</button>
      </div>}
    </section>
    {control==='practice' && quiz.length>0 && <PracticeHud total={quiz.length} answered={answered.length} correct={correct}/>}
    {!full && visible.length>limit && <button type="button" className={styles.more} onClick={()=>setLimit(limit+practicePageSize)}>Show more questions</button>}
    </>}
  </>;
}
