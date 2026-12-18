import { coreQuestionSignature } from './sscCorePractice';
export type Block = string | string[][];
export type Question = {
  n:number; parts:Block[][]; units:number[]; type?:string; key?:string|null; acceptedAnswers?:string[]; slo?:string|null;
  paperSlo?:string; additionalSlos?:string[]; repeatGroup?:string;
  reason?:string; reviewNote?:string; mapped?:boolean; outOfSyllabus?:string; mappedGrade?:'IX'|'X'; answerSource?:{paper:string;n:number;year:number;kind:string; grade?:'IX'|'X'; translated?:boolean}; underline?:string; reference?:string; editorial?:boolean; tableOptions?:boolean; explanations?:string[];
};
export type Paper = {
  id:string; year:number; kind:string; part:number; lang:string; url:string; questions:Question[];
};

function questionPriority(question: Question) {
  const scored = question.key || question.acceptedAnswers;
  return (scored ? question.editorial ? 2 : 4 : 0) + Number(Boolean(question.explanations || question.reason));
}

export function answers(q:Question) {
  return q.key ? [q.key] : q.acceptedAnswers ?? [];
}

export function quizChoice(q:Question,i:number) {
  const letter='ABCD'[i];
  if(q.tableOptions){
    const table=q.parts[0].find((block):block is string[][]=>Array.isArray(block)&&block.some(row=>row[0]===letter));
    const row=table?.find(row=>row[0]===letter);
    if(row) return row.slice(1).join(' · ');
  }
  return quizText(q.parts[i+1]);
}

export function quizText(parts:Block[],underline?:string) {
  return parts.map(block=>{
    if(typeof block==='string'){
      if(block.startsWith('/ssc-core/')) return '![Paper diagram]('+block+')';
      return underline ? block.replace(underline,()=>'<u>'+underline+'</u>') : block;
    }
    return block.map(row=>'| '+row.map(cell=>cell.replaceAll('|','\\|')).join(' | ')+' |').join('\n');
  }).join('\n\n');
}

export function groupCoreQuestions(entries:{p:Paper;q:Question}[],full:boolean,slo:string) {
  const groups = new Map<string, typeof entries>();
  for (const entry of entries) {
    const {p,q} = entry;
    if (slo && q.slo !== slo && !q.additionalSlos?.includes(slo) && `paper:${p.year}:${q.paperSlo}` !== slo) continue;
    const id = full ? `${p.id}-${q.n}` : q.repeatGroup ?? coreQuestionSignature(q.parts);
    const group = groups.get(id);
    if (group) group.push(entry);
    else groups.set(id, [entry]);
  }
  const visible = [...groups.values()];
  if (!full) {
    const compare = (a: typeof entries[number], b: typeof entries[number]) =>
      questionPriority(b.q)-questionPriority(a.q) || b.p.year-a.p.year;
    visible.forEach(group => group.sort(compare));
    visible.sort(([a],[b]) => compare(a,b));
  }
  return visible;
}
