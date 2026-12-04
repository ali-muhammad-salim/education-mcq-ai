'use client';

import { useState } from 'react';
import type { EnglishAnnualMcq, EnglishAnnualWritten } from '@/lib/sscEnglishAnnual';
import styles from './MaterialLayout.module.css';
import paperStyles from './SscEnglishPastPaper.module.css';

const choices = ['A', 'B', 'C', 'D'];

function answerFeedback(item: EnglishAnnualMcq, answer?: string) {
  if (!item.publishedKey) return 'This question has no verified key.';
  if (!item.acceptedChoices.length) return `Published entry: ${item.publishedKey}. This question is unscored.`;
  const result = answer ? (item.acceptedChoices.includes(answer) ? 'Correct' : 'Incorrect') : 'Unanswered';
  return `${result}. Board key: ${item.publishedKey}.`;
}

export default function SscEnglishPastPaper({ title, pdf, audio, markingGuide, mcqs, written }: {
  title: string;
  pdf: string;
  audio?: string;
  markingGuide?: string;
  mcqs: EnglishAnnualMcq[];
  written: EnglishAnnualWritten[];
}) {
  const [page, setPage] = useState(1);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [review, setReview] = useState(false);
  const keyed = mcqs.filter(item => item.acceptedChoices.length);
  const score = keyed.filter(item => item.acceptedChoices.includes(answers[item.number])).length;
  const currentPdf = `${pdf}#page=${page}`;

  const pageLink = (pageNumber: number, label: string) =>
    <a href="#english-original-paper" className={styles.button} onClick={event => {
      if (window.matchMedia('(min-width: 820px)').matches) event.preventDefault();
      setPage(pageNumber);
    }}>{label}</a>;

  return <div className={paperStyles.reader}>
    <aside className={paperStyles.original} id="english-original-paper" aria-label="Original paper">
      <div className={styles.actions}>
        <a href={currentPdf} className={styles.button} target="_blank" rel="noreferrer">Open PDF at page {page}</a>
        {markingGuide && <a href={markingGuide} className={styles.button} target="_blank" rel="noreferrer">Open board e-marking notes</a>}
      </div>
      {audio && mcqs.some(question => question.skill === 'listening') && <div>
        <p className={styles.muted}>Original listening recording</p>
        <audio controls preload="none" src={audio} aria-label="Original listening recording" className={paperStyles.audio} />
      </div>}
      <iframe key={page} className={`${styles.original} ${paperStyles.frame}`} src={currentPdf} title={`${title}, PDF page ${page}`} />
    </aside>

    <section className={paperStyles.questionList} aria-label={mcqs.length ? 'Digital answer sheet' : 'Written question index'}>
      {mcqs.length > 0 && <>
        <h2>Digital answer sheet</h2>
        <p>Use the original PDF to read each question and select its answer here.</p>
        {keyed.length === 0 && <p className={styles.muted}>A verified answer key is unavailable for this set.</p>}
        {mcqs.map((item, index) => <div className={paperStyles.card} key={item.number} id={`question-${item.number}`}>
          {(index === 0 || mcqs[index - 1].section !== item.section) && <div className={paperStyles.sectionTitle}>
            <strong>{item.section}</strong>{pageLink(item.passagePage, 'Open passage')}
          </div>}
          <fieldset className={paperStyles.answers}>
            <legend>Question {item.number}</legend>
            {pageLink(item.page, `PDF p. ${item.page}`)}
            <div className={paperStyles.choiceRow}>
              {choices.map(choice => <label key={choice} className={paperStyles.choice}>
                <input type="radio" name={`english-question-${item.number}`} value={choice}
                  checked={answers[item.number] === choice} onChange={() => {
                    setAnswers(previous => ({ ...previous, [item.number]: choice }));
                    setReview(false);
                  }} /> {choice}
              </label>)}
            </div>
          </fieldset>
          {review && <p className={paperStyles.feedback}>{answerFeedback(item, answers[item.number])}</p>}
        </div>)}
        {keyed.length > 0 && <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={() => setReview(!review)}>
            {review ? 'Hide results' : 'Check answers'}
          </button>
          {review && <strong role="status">{score} of {keyed.length} scorable questions correct</strong>}
        </div>}
      </>}
      {written.length > 0 && <>
        <h2>Written practice</h2>
        <p>Open each prompt in the original PDF. Follow the paper’s instructions for choosing writing alternatives.</p>
        {written.map(item => <section className={paperStyles.card} key={item.number} id={`question-${item.number}`}>
          <h3>Question {item.number} · {item.label}</h3>
          <div className={styles.actions}>
            {item.passagePage && pageLink(item.passagePage, 'Open reading passage')}
            {pageLink(item.page, `Open prompt on PDF p. ${item.page}`)}
          </div>
          <label className={paperStyles.responseLabel} htmlFor={`english-response-${item.number}`}>Your response</label>
          <textarea className={paperStyles.response} id={`english-response-${item.number}`} rows={4} />
        </section>)}
      </>}
    </section>
  </div>;
}
