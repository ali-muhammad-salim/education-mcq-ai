'use client';

import { useState } from 'react';
import QuestionDiagram from './QuestionDiagram';
import type { EnglishAnnualMcq, EnglishAnnualWritten } from '@/lib/sscEnglishAnnual';
import styles from './MaterialLayout.module.css';
import paperStyles from './SscEnglishPastPaper.module.css';

const choices = ['A', 'B', 'C', 'D'];

function promptWithEmphasis(text: string) {
  return text.split(/\{\{(.+?)\}\}/).map((part, index) =>
    index % 2 ? <u key={index}>{part}</u> : part,
  );
}

function SourceText({ lines, label, collapsed = false }: { lines: string[]; label: string; collapsed?: boolean }) {
  const text = <div className={paperStyles.urduText} lang="ur" dir="rtl">
    {lines.map((line, index) => <div key={index}>{promptWithEmphasis(line)}</div>)}
  </div>;
  return collapsed
    ? <details className={paperStyles.sourceText}><summary>{label}</summary>{text}</details>
    : <div className={paperStyles.sourceText} aria-label={label}>{text}</div>;
}

type PaperSourceText = Partial<Record<'reading' | 'listening' | 'written', Record<string, string[]>>>;

function answerFeedback(item: EnglishAnnualMcq, answer?: string) {
  if (!item.publishedKey) return 'This question has no verified key.';
  if (!item.acceptedChoices.length) return `Published entry: ${item.publishedKey}. This question is unscored.`;
  const result = answer ? (item.acceptedChoices.includes(answer) ? 'Correct' : 'Incorrect') : 'Unanswered';
  return `${result}. Board key: ${item.publishedKey}.`;
}

export default function SscEnglishPastPaper({ title, pdf, audio, listeningPassages, markingGuide, mcqs, written, contentLanguage = 'en', sourceText }: {
  title: string;
  pdf: string;
  audio?: string;
  listeningPassages?: string;
  markingGuide?: string;
  mcqs: EnglishAnnualMcq[];
  written: EnglishAnnualWritten[];
  contentLanguage?: 'en' | 'ur';
  sourceText?: PaperSourceText;
}) {
  const [page, setPage] = useState(1);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [review, setReview] = useState(false);
  const keyed = mcqs.filter(item => item.acceptedChoices.length);
  const digital = mcqs.some(item => item.stem && item.options) || written.some(item => item.prompt);
  const answerSheetTitle = contentLanguage === 'ur' ? 'PDF-guided answer sheet' : 'Digital answer sheet';
  const score = keyed.filter(item => item.acceptedChoices.includes(answers[item.number])).length;
  const currentPdf = `${pdf}#page=${page}`;

  const pageLink = (pageNumber: number, label: string) => digital
    ? <a href={`${pdf}#page=${pageNumber}`} className={styles.button} target="_blank" rel="noreferrer">{label}</a>
    : <a href="#english-original-paper" className={styles.button} onClick={event => {
      if (window.matchMedia('(min-width: 820px)').matches) event.preventDefault();
      setPage(pageNumber);
    }}>{label}</a>;

  return <div className={digital ? paperStyles.digitalReader : paperStyles.reader}>
    <aside className={paperStyles.original} id="english-original-paper" aria-label="Original paper">
      {(!digital || markingGuide) && <div className={styles.actions}>
        {!digital && <a href={currentPdf} className={styles.button} target="_blank" rel="noreferrer">Open PDF at page {page}</a>}
        {markingGuide && <a href={markingGuide} className={styles.button} target="_blank" rel="noreferrer">Open board e-marking notes</a>}
      </div>}
      {audio && mcqs.some(question => question.skill === 'listening') && <div>
        <p className={styles.muted}>Original listening recording</p>
        <audio controls preload="none" src={audio} aria-label="Original listening recording" className={paperStyles.audio} />
      </div>}
      {!digital && <iframe key={page} className={`${styles.original} ${paperStyles.frame}`} src={currentPdf} title={`${title}, PDF page ${page}`} />}
    </aside>

    <section className={paperStyles.questionList} aria-label={mcqs.length ? (digital ? 'Digital paper' : answerSheetTitle) : 'Written practice'}>
      {mcqs.length > 0 && <>
        <h2>{digital ? 'Digital paper' : answerSheetTitle}</h2>
        <p>{digital
          ? sourceText?.reading
            ? 'Read the passages and questions below. Use the original PDF to compare the printed wording.'
            : 'Read the questions below. Open the original PDF for the reading passages and exact printed wording.'
          : 'Use the original PDF to read each question and select its answer here.'}</p>
        {keyed.length === 0 && <p className={styles.muted}>A verified answer key is unavailable for this set.</p>}
        {mcqs.map((item, index) => {
          const startsSection = index === 0 || mcqs[index - 1].section !== item.section;
          const scriptPage = item.passagePage === 2 ? 1 : 2;
          const readingText = sourceText?.reading?.[item.passagePage];
          const listeningText = sourceText?.listening?.[scriptPage];
          return <div className={paperStyles.card} key={item.number} id={`question-${item.number}`}>
          {startsSection && <div className={paperStyles.sectionTitle}>
            <strong>{item.section}</strong>
            {(!digital || item.skill === 'reading') && pageLink(item.passagePage, 'Open passage')}
            {listeningPassages && item.skill === 'listening' &&
              <a className={styles.button} href={`${listeningPassages}#page=${scriptPage}`}
                target="_blank" rel="noreferrer">Open listening script</a>}
          </div>}
          {startsSection && item.skill === 'reading' && readingText &&
            <SourceText lines={readingText} label={item.section} />}
          {startsSection && item.skill === 'listening' && listeningText &&
            <SourceText lines={listeningText} label="Read listening script" collapsed />}
          <fieldset className={paperStyles.answers}>
            <legend>Question {item.number}</legend>
            {item.stem && <p className={paperStyles.urduText} lang={contentLanguage} dir="rtl">{promptWithEmphasis(item.stem)}</p>}
            {!item.stem && pageLink(item.page, `PDF p. ${item.page}`)}
            {item.stem && item.compareSource && <a href={`${pdf}#page=${item.page}`} target="_blank" rel="noreferrer">
              Check original wording
            </a>}
            <div className={item.options ? paperStyles.digitalChoices : paperStyles.choiceRow}>
              {choices.map((choice, index) => <label key={choice} className={paperStyles.choice}>
                <input type="radio" name={`english-question-${item.number}`} value={choice}
                  checked={answers[item.number] === choice} onChange={() => {
                    setAnswers(previous => ({ ...previous, [item.number]: choice }));
                    setReview(false);
                  }} /> <strong>{choice}</strong>
                {item.options && <span className={paperStyles.urduText} lang={contentLanguage} dir="rtl">{item.options[index]}</span>}
              </label>)}
            </div>
          </fieldset>
          {review && <p className={paperStyles.feedback}>{answerFeedback(item, answers[item.number])}</p>}
          </div>;
        })}
        {keyed.length > 0 && <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={() => setReview(!review)}>
            {review ? 'Hide results' : 'Check answers'}
          </button>
          {review && <strong role="status">{score} of {keyed.length} scorable questions correct</strong>}
        </div>}
      </>}
      {written.length > 0 && <>
        <h2>Written practice</h2>
        <p>{digital
          ? 'Read the prompts below. Use the linked PDF pages to compare the printed wording.'
          : 'Open each prompt in the original PDF. Follow the paper’s instructions for choosing writing alternatives.'}</p>
        {written.map(item => <section className={paperStyles.card} key={item.number} id={`question-${item.number}`}>
          <h3>Question {item.number} · {item.label}{item.marks ? ` · ${item.marks} marks` : ''}</h3>
          {sourceText?.written?.[item.number] &&
            <SourceText lines={sourceText.written[item.number]} label="Source passage or verse" />}
          {item.figure && <div className={paperStyles.figure}><QuestionDiagram src={item.figure.src} alt={item.figure.alt} /></div>}
          {item.prompt && <p className={paperStyles.urduText} lang={contentLanguage} dir="rtl">{item.prompt}</p>}
          {item.points && <ul className={paperStyles.urduText} lang={contentLanguage} dir="rtl">
            {item.points.map(point => <li key={point}>{point}</li>)}
          </ul>}
          <div className={styles.actions}>
            {item.passagePage && pageLink(item.passagePage, digital ? 'Open source passage or verse' : 'Open reading passage')}
            {(!digital || (!item.passagePage && (contentLanguage !== 'ur' || item.compareSource))) && pageLink(item.page, item.compareSource
              ? `Check original wording · PDF p. ${item.page}`
              : `Open prompt on PDF p. ${item.page}`)}
          </div>
          <label className={paperStyles.responseLabel} htmlFor={`english-response-${item.number}`}>Your response</label>
          <textarea className={paperStyles.response} lang={contentLanguage} dir={contentLanguage === 'ur' ? 'rtl' : 'ltr'} id={`english-response-${item.number}`} rows={4} />
        </section>)}
      </>}
    </section>
  </div>;
}
