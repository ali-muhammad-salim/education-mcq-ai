import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const load = name => JSON.parse(readFileSync(new URL('../data/sscCore/' + name + '.json', import.meta.url), 'utf8'));
const outcomes = load('outcomes');
const totals = {papers:0, mcqs:0, crqs:0, erqs:0, published:0, matched:0, worked:0, explanations:0, perOption:0, slos:0, urduPapers:0};
const paperBanks = Object.fromEntries(['iIX','iX','pIX','pX'].map(scope => [scope, load(scope)]));
for (const [scope,papers] of Object.entries(paperBanks)) {
  assert.equal(new Set(papers.map(p=>p.id)).size, papers.length, scope + ' duplicate source');
  const units = new Set(Object.keys(outcomes[scope]).map(code=>Number(code.split('.')[0])));
  const repeatGroups = new Map();
  for (const p of papers) {
    assert.ok(p.url.startsWith('https://') && p.url.endsWith('.pdf'), p.id);
    const original = new URL('../public/ssc-core/documents/' + p.id + '.pdf', import.meta.url);
    assert.equal(readFileSync(original).subarray(0, 5).toString(), '%PDF-', p.id + ' invalid local PDF');
    if (!p.part || (!p.questions.length && p.lang === 'Urdu')) continue;
    totals.papers++;
    if (p.lang === 'Urdu') totals.urduPapers++;
    assert.ok(p.questions.length, p.id);
    if (p.part===1) {
      const count = p.year<2020 ? 20 : p.year===2022 ? 40 : p.year===2026 && scope==='iIX' ? 50 : 30;
      assert.equal(p.questions.length,count,p.id);
    }
    for (const [i,q] of p.questions.entries()) {
      const label=p.id+' Q'+q.n;
      assert.equal(q.n,i+1,label);
      const target = q.mappedGrade ? scope[0] + q.mappedGrade : scope;
      if (q.mappedGrade) assert.ok(q.mapped && q.slo && ['IX','X'].includes(q.mappedGrade), label);
      const currentUnits = new Set(Object.keys(outcomes[target]).map(code=>Number(code.split('.')[0])));
      assert.ok(q.units.length && q.units.every(n=>currentUnits.has(n)),label);
      assert.ok(q.parts[0].length,label);
      assert.equal(q.parts.length,p.part===1?5:1,label);
      if (q.tableOptions) {
        const table=q.parts[0].find(Array.isArray);
        assert.equal(table.slice(-4).map(row=>row[0]).join(''),'ABCD',label);
      } else assert.ok(q.parts.every(part=>part.length),label);
      if (p.part===2) assert.ok(['crqs','erqs'].includes(q.type),label);
      totals[q.type || 'mcqs']++;
      if (q.key) {
        assert.match(q.key,/^[ABCD]$/,label);
        totals[q.editorial?'worked':q.answerSource?'matched':'published']++;
      }
      if (q.acceptedAnswers) {
        assert.ok(p.part===1 && !q.key && !q.editorial && !q.answerSource,label);
        assert.ok(q.acceptedAnswers.length>1 && new Set(q.acceptedAnswers).size===q.acceptedAnswers.length,label);
        assert.ok(q.acceptedAnswers.every(letter=>/^[ABCD]$/.test(letter)),label);
        totals.published++;
      }
      if (q.answerSource) {
        const sourcePapers = q.answerSource.grade ? paperBanks[scope[0] + q.answerSource.grade] : papers;
        const source = sourcePapers.find(({id})=>id===q.answerSource.paper);
        assert.equal(source?.lang,q.answerSource.translated ? "English" : p.lang,label);
        const sourceQuestion = source?.questions[q.answerSource.n - 1];
        assert.ok(sourceQuestion?.key, label);
        if (q.answerSource.translated) {
          assert.equal(p.lang, "Urdu", label);
          assert.equal(q.key, sourceQuestion.key, label + " answer order differs from the English source");
        }
      }
      if (q.reason) assert.ok(q.key,label);
      if (q.reason || q.explanations) totals.explanations++;
      if (q.explanations) {
        assert.ok(p.part===1 && (q.key || q.acceptedAnswers || q.reviewNote?.trim()),label);
        assert.ok(q.explanations.length===4 && q.explanations.every(reason=>reason.trim()),label);
        totals.perOption++;
      }
      if (q.outOfSyllabus) {
        assert.ok(typeof q.outOfSyllabus === 'string' && q.outOfSyllabus.trim(), label);
        assert.ok(!q.slo && !q.additionalSlos?.length && !q.mapped, label);
      }
      if (q.slo) {
        assert.ok(outcomes[target][q.slo],label + ' SLO is absent from the listed syllabus');
        assert.ok(q.units.includes(Number(q.slo.split('.')[0])),label);
        totals.slos++;
      }
      if (q.additionalSlos) {
        assert.ok(q.slo && new Set([q.slo,...q.additionalSlos]).size===q.additionalSlos.length+1,label);
        assert.ok(q.additionalSlos.every(code=>outcomes[target][code] && q.units.includes(Number(code.split('.')[0]))),label);
      }
      if (q.paperSlo) {
        assert.match(q.paperSlo,/^\d+\.\d+\.\d+$/,label);
        assert.ok(units.has(Number(q.paperSlo.split('.')[0])),label);
      }
      if (q.repeatGroup) {
        assert.ok(q.repeatGroup.startsWith(scope+'-'),label);
        const group = repeatGroups.get(q.repeatGroup) ?? [];
        group.push(q.type ?? 'mcqs');
        repeatGroups.set(q.repeatGroup,group);
      }
      for (const block of q.parts.flat()) {
        if (Array.isArray(block)) {
          assert.ok(block.every(row=>row.length===block[0].length),label);
        } else if (block.startsWith('/ssc-core/')) {
          assert.ok(existsSync(new URL('../public'+block,import.meta.url)),label);
        } else assert.ok(block.trim() && !block.includes('�'),label);
      }
    }
  }
  for (const [id,group] of repeatGroups) {
    assert.ok(group.length>1 && new Set(group).size===1,id);
  }
}
console.table(totals);
