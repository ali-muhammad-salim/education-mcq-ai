import { sources, chapters } from '@/lib/corePapers';
import { quizChoice, answers, groupCoreQuestions, quizText, type Paper } from '@/lib/coreQuiz';
import { normalizeQuestion } from './scoring';

export async function coreAssessment(code:string) {
  const match=/^SSC~([ip](?:IX|X))~(paper|all|[1-9]|10)~([a-z0-9-]{1,50})~(English|Urdu)~(all|(?:paper:\d{4}:)?[\d.]{1,20})$/i.exec(code);
  if (!match) return null;
  const [,key,unit,source,lang,filter]=match.map(v=>v.toLowerCase());
  const subject=Object.keys(sources).find(k=>k.toLowerCase()===key) as keyof typeof sources;
  const grade=subject.slice(1);
  const full=unit==='paper';
  if(full && (source==='all'||filter!=='all')) return null;
  const other=(subject[0]+(grade==='IX'?'X':'IX')) as keyof typeof sources;
  const papers:Paper[]=[...(await sources[subject]()).default,...(full?[]:(await sources[other]()).default)] as Paper[];
  const entries=papers.filter(p=>p.part===1 && p.lang.toLowerCase()===lang && (source==='all'||source===p.id.toLowerCase()))
    .flatMap(p=>p.questions.filter(q=>full || (!q.outOfSyllabus && (q.type??'mcqs')==='mcqs' &&
      (q.mappedGrade??p.id.split('-')[0].slice(1))===grade && (unit==='all'||q.units.includes(Number(unit))))).map(q=>({p,q})));
  const name=subject[0]==='i'?'Islamiyat':'Pakistan Studies';
  const paper=entries[0]?.p;
  const title=grade+' '+name+' · '+(full && paper ? paper.year+(paper.kind==='model'?' Model':'')+' Paper I'
    :unit==='all'?'All chapters':'Unit '+unit)+' · '+(paper?.lang ?? lang);
  const questions=groupCoreQuestions(entries,full,filter==='all'?'':filter).flatMap(([{q}])=>{
    const keys=answers(q);
    if(!keys.length)return [];
    const offset=grade==='IX'?1:subject[0]==='i'?5:6;
    return [normalizeQuestion({
      questionType:'MCQ_SINGLE',stemText:quizText(q.parts[0],q.underline),
      provenance:'PAST_PAPER',acceptAnyCorrectOption:keys.length>1?true:undefined,
      topicName:chapters[subject][q.units[0]-offset],sloCode:q.slo??undefined,
      explanation:q.reason||q.explanations?.[keys[0].charCodeAt(0)-65],
      options:q.parts.slice(1).map((_,i)=>({
        id:'ABCD'[i],text:quizChoice(q,i),isCorrect:keys.includes('ABCD'[i]),feedback:q.explanations?.[i],
      })),
    })];
  });
  return questions.length?{title,questions}:null;
}
