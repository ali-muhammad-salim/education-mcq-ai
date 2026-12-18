'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronRight, Eye, EyeOff, Lightbulb, Play } from 'lucide-react';
import type { BoardInfo, ClassDefinition } from '@/lib/boardCatalog';
import type { SubjectMeta } from '@/lib/subjectMetadata';
import MathText from '@/components/MathText';
import StructuredContent from '@/components/StructuredContent';
import QuestionDiagram from '@/components/QuestionDiagram';
import { ProvenanceBadge, ProvenanceCallout } from '@/components/ProvenanceBadge';
import booklet from '@/components/ChapterTheoryBooklet.module.css';
import { uniqueQuestions } from '@/lib/uniqueQuestions';
import type { ChapterUnitData, TheorySectionMode } from '@/components/ChapterTheoryPracticeClient';

type UnitSectionMode = Exclude<TheorySectionMode, 'notes'>;

interface Props {
  board: BoardInfo;
  classDef: ClassDefinition;
  meta: SubjectMeta;
  baseUrl: string;
  mode: UnitSectionMode;
  unit: ChapterUnitData;
  paperQuestionsOnly?: boolean;
  hasChapterMcqs?: boolean;
}

const SECTION_META: Record<UnitSectionMode, { paperLine: string; kind: string }> = {
  crqs: {
    paperLine: 'Paper II · Constructed Response Questions (CRQs)',
    kind: 'CRQ',
  },
  erqs: {
    paperLine: 'Paper II · Extended Response Questions (ERQs)',
    kind: 'ERQ',
  },
  numericals: {
    paperLine: 'Numericals & Formula Applications',
    kind: 'Numerical',
  },
};

const SERIF = "var(--font-booklet-serif, 'Source Serif 4', Georgia, serif)";
const SANS = "var(--font-ui-sans, 'Inter', system-ui, sans-serif)";

export default function ChapterTheoryUnitClient({ board, classDef, meta, baseUrl, mode, unit, paperQuestionsOnly = false, hasChapterMcqs = true }: Props) {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [draftResponses, setDraftResponses] = useState<Record<string, string>>({});
  const [showAllSolutions, setShowAllSolutions] = useState(false);

  const sectionInfo = SECTION_META[mode];
  const crqErqItems = mode === 'numericals' ? [] : uniqueQuestions(mode === 'crqs' ? unit.crqs : unit.erqs);
  const numericalItems = mode === 'numericals' ? uniqueQuestions(unit.numericals) : [];
  const items = mode === 'numericals' ? numericalItems : crqErqItems;
  const totalMarks = items.reduce((acc, i) => acc + (i.marks || 0), 0);
  const allItemsHaveMarks = items.every(item => item.marks != null);
  const examYears = [...new Set(items.map(i => i.examYear).filter(Boolean))].sort();

  const toggleReveal = (id: string) => {
    setRevealedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="chapter-theory-sheet" style={{ maxWidth: '1280px', margin: '0 auto', padding: '1.5rem 1rem 5rem 1rem', fontFamily: SANS }}>
      {/* Chapter compilation header (distinct from official single-paper covers) */}
      <div
        style={{
          background: 'var(--card-bg, #ffffff)',
          border: '1px solid var(--border-color, #cbd5e1)',
          borderTop: '4px solid #7c3aed',
          borderRadius: '8px',
          padding: '1.35rem 1.65rem 1.2rem 1.65rem',
          marginBottom: '1.25rem',
          fontFamily: SANS,
          color: 'var(--text-color, #111827)',
        }}
      >
        <ProvenanceBadge
          tier="rise-compilation"
          board={board.shortCode}
          classLabel={classDef.name}
          subject={meta.title}
          yearSession={examYears.length > 0 ? examYears.join(', ') : undefined}
        />
        <h1 style={{ fontFamily: SANS, color: 'var(--text-color, #111827)', fontSize: '1.35rem', fontWeight: 800, margin: '0.65rem 0 0.35rem 0', lineHeight: 1.3 }}>
          Unit {unit.unitNumber}: {unit.name} — {sectionInfo.paperLine}
        </h1>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-light, #475569)', margin: '0 0 0.85rem 0', lineHeight: 1.5 }}>
          {paperQuestionsOnly
            ? `Compiled chapter practice from ${board.shortCode} board papers (${classDef.level >= 11 ? 'HSSC' : 'SSC'} · ${classDef.name}) with Rise Learner worked solutions.`
            : `Independent Rise Learner study compilation aligned to ${board.shortCode} ${classDef.name} ${meta.title} (${examYears.length > 0 ? `past papers ${examYears.join(', ')} & practice` : 'syllabus-aligned theory practice'}).`}
        </p>
        <div
          style={{
            paddingTop: '0.65rem',
            borderTop: '1px solid var(--border-color, #e2e8f0)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
            fontSize: '0.82rem',
          }}
        >
          <span style={{ color: 'var(--text-light, #475569)', fontWeight: 600 }}>
            {board.fullName} · {classDef.level >= 11 ? 'HSSC' : 'SSC'}
          </span>
          <span style={{ fontFamily: SANS, fontSize: '0.78rem', fontWeight: 700, color: '#0b5e4a' }}>
            {items.length} {sectionInfo.kind} Items{allItemsHaveMarks && ` · ${totalMarks} Marks Total`}
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.75rem',
        }}
      >
        <Link
          href={`${baseUrl}/${mode}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            background: 'var(--card-bg, #ffffff)',
            color: '#0b5e4a',
            border: '1.5px solid #0b5e4a',
            padding: '0.55rem 1.1rem',
            borderRadius: '8px',
            fontSize: '0.86rem',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          <ArrowLeft size={15} />
          <span>All Chapters — {meta.title} {sectionInfo.kind}s</span>
        </Link>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
          {hasChapterMcqs && <Link
            href={`${baseUrl}/mcqs/chapter-wise/${unit.unitNumber}?quiz=1`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: '#0b5e4a',
              color: '#ffffff',
              border: '1.5px solid #0b5e4a',
              padding: '0.55rem 1.1rem',
              borderRadius: '8px',
              fontSize: '0.86rem',
              fontWeight: 800,
              textDecoration: 'none',
            }}
          >
            <Play size={15} aria-hidden="true" />
            <span>Start quiz</span>
          </Link>}

          {!paperQuestionsOnly && <button
            type="button"
            onClick={() => setShowAllSolutions(!showAllSolutions)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 1rem',
              borderRadius: '8px',
              border: '1.5px solid #0b5e4a',
              background: showAllSolutions ? '#ecfdf5' : '#ffffff',
              color: '#0b5e4a',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
            }}
          >
            {showAllSolutions ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{showAllSolutions ? 'Hide All Solutions (Self-Test)' : 'Show All Solutions & Rubrics'}</span>
          </button>}
        </div>
      </div>

      {/* Question sheets: 2-column desktop booklet (68ch + sticky jump rail), single-column mobile */}
      <div className={booklet.bookletShell}>
        <div className={booklet.bookletColumn}>
          <div className={booklet.questionList}>
        {mode === 'numericals'
          ? numericalItems.map((item, index) => {
              const isOpen = showAllSolutions || revealedIds[item.id];
              const sourceReference = `${item.sourceTitle}, original reference ${item.questionNumber}`;
              return (
                <article
                  id={`unit-q-${index + 1}`}
                  key={item.id}
                  className={booklet.questionSheet}
                >
                  {/* Exam header: question number box + source paper + marks */}
                  <div className={booklet.questionHead}>
                    <div className={booklet.questionMetaGroup}>
                      <span className={booklet.qNumber}>
                        {`Q.${index + 1}.`}
                      </span>
                      {item.sourceHref ? (
                        <Link
                          href={item.sourceHref}
                          aria-label={sourceReference}
                          title={sourceReference}
                          style={{
                            fontFamily: SANS,
                            background: '#f1f5f9',
                            color: '#0f172a',
                            padding: '3px 9px',
                            borderRadius: '5px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          {item.sourceTitle} ↗
                        </Link>
                      ) : (
                        <span title={sourceReference} style={{ fontFamily: SANS, fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-light, #475569)' }}>
                          {item.sourceTitle}
                        </span>
                      )}
                      {item.currentSlo && (
                        <Link
                          href={`${baseUrl}/syllabus#slo-${item.currentSlo}`}
                          style={{
                            fontFamily: SANS,
                            background: '#ecfdf5',
                            color: '#0b5e4a',
                            border: '1px solid #a7f3d0',
                            padding: '3px 9px',
                            borderRadius: '5px',
                            fontSize: '0.76rem',
                            fontWeight: 800,
                            textDecoration: 'none',
                          }}
                        >
                          2025 SLO {item.currentSlo} ↗
                        </Link>
                      )}
                    </div>

                    {item.marks != null && (
                      <span className={booklet.marksBadge}>
                        [{item.marks} {item.marks === 1 ? 'Mark' : 'Marks'}]
                      </span>
                    )}
                  </div>

                  <div className={booklet.questionBody}>
                    <StructuredContent text={item.problem} />
                  </div>

                  {item.diagramUrl && (
                    <div style={{ textAlign: 'center', margin: '1rem 0' }}>
                      <QuestionDiagram
                        src={item.diagramUrl}
                        alt={`Diagram for ${item.questionNumber}`}
                      />
                    </div>
                  )}

                  {item.formula && (
                    <div style={{ fontFamily: SANS, marginBottom: '0.85rem', fontSize: '0.88rem', color: '#0369a1', background: '#f0f9ff', padding: '0.5rem 0.85rem', borderRadius: '6px', border: '1px solid #bae6fd' }}>
                      <strong>Key Formula: </strong>
                      <MathText text={item.formula} />
                    </div>
                  )}

                  {item.solution && <button
                    type="button"
                    onClick={() => toggleReveal(item.id)}
                    style={{
                      fontFamily: SANS,
                      background: '#f1f5f9',
                      color: '#0b5e4a',
                      border: '1px solid #cbd5e1',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      marginBottom: isOpen ? '0.85rem' : 0,
                    }}
                  >
                    {isOpen ? 'Hide Worked Solution' : 'Show Worked Solution & Marking Steps'}
                  </button>}

                  {item.solution && isOpen && (
                    <ProvenanceCallout tier="rise-explanation">
                      {item.rubric && item.rubric.length > 0 && (
                        <div style={{ marginBottom: '0.85rem', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(124, 58, 237, 0.2)' }}>
                          <div style={{ fontFamily: SANS, fontSize: '0.82rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                            Marking Steps &amp; Checking Guidance:
                          </div>
                          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.86rem', lineHeight: 1.5 }}>
                            {item.rubric.map((r, rIdx) => (
                              <li key={rIdx}>
                                <MathText text={r.description} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <div style={{ fontSize: '0.98rem', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
                        <StructuredContent text={item.solution} />
                      </div>
                      {item.betterResponseImage && (
                        <div style={{ marginTop: '0.85rem' }}>
                          <div style={{ marginBottom: '0.35rem' }}>
                            <ProvenanceBadge tier="official-marking" label="OFFICIAL E-MARKING CANDIDATE SCRIPT" />
                          </div>
                          <QuestionDiagram
                            src={item.betterResponseImage}
                            alt={`Better candidate calculation for ${item.questionNumber}`}
                          />
                        </div>
                      )}
                    </ProvenanceCallout>
                  )}
                </article>
              );
            })
          : crqErqItems.map((item, index) => {
              const isOpen = showAllSolutions || revealedIds[item.id];
              const sourceReference = `${item.sourceTitle}, original reference ${item.questionNumber}`;
              return (
                <article
                  id={`unit-q-${index + 1}`}
                  key={item.id}
                  className={booklet.questionSheet}
                >
                  {/* Exam header: question number box + source paper + marks */}
                  <div className={booklet.questionHead}>
                    <div className={booklet.questionMetaGroup}>
                      <span className={booklet.qNumber}>
                        {`Q.${index + 1}.`}
                      </span>
                      {item.sourceHref ? (
                        <Link
                          href={item.sourceHref}
                          aria-label={sourceReference}
                          title={sourceReference}
                          style={{
                            fontFamily: SANS,
                            background: '#f1f5f9',
                            color: '#0f172a',
                            padding: '3px 9px',
                            borderRadius: '5px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          {item.sourceTitle} ↗
                        </Link>
                      ) : (
                        <span title={sourceReference} style={{ fontFamily: SANS, fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-light, #475569)' }}>
                          {item.sourceTitle}
                        </span>
                      )}
                      {item.additionalSources?.map(source => (
                        <Link key={source.href} href={source.href} style={{ fontFamily: SANS, fontSize: '0.76rem', fontWeight: 700 }}>
                          {source.title} ↗
                        </Link>
                      ))}
                      {item.currentSlo ? (
                        <Link
                          href={`${baseUrl}/syllabus#slo-${item.currentSlo}`}
                          style={{
                            fontFamily: SANS,
                            background: '#ecfdf5',
                            color: '#0b5e4a',
                            border: '1px solid #a7f3d0',
                            padding: '3px 9px',
                            borderRadius: '5px',
                            fontSize: '0.76rem',
                            fontWeight: 800,
                            textDecoration: 'none',
                          }}
                        >
                          Current 2025 SLO {item.currentSlo} ↗
                        </Link>
                      ) : item.outOfSyllabus ? (
                        <span style={{ fontFamily: SANS, background: '#f1f5f9', color: '#475569', padding: '3px 8px', borderRadius: '5px', fontSize: '0.76rem', fontWeight: 600 }}>
                          Out of 2025 Syllabus
                        </span>
                      ) : null}
                    </div>

                    {item.marks != null && (
                      <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-color, #111827)' }}>
                        [{item.marks}] · Level {item.cognitiveLevel || 'U'}
                      </span>
                    )}
                  </div>

                  <div style={{ fontSize: '1.1rem', fontWeight: 400, color: 'var(--text-color, #1f2937)', lineHeight: 1.7, marginBottom: '1rem' }}>
                    {item.choiceInstruction && <p style={{ fontFamily: SANS, fontSize: '0.85rem' }}>Original paper: {item.choiceInstruction}</p>}
                    <StructuredContent text={item.questionText} />
                  </div>

                  {item.diagramUrl && (
                    <div style={{ textAlign: 'center', margin: '1rem 0' }}>
                      <QuestionDiagram
                        src={item.diagramUrl}
                        alt={`Diagram for ${item.questionNumber}`}
                      />
                    </div>
                  )}

                  {/* Optional student self-practice scratchpad */}
                  <div style={{ marginBottom: '0.85rem' }}>
                    <textarea
                      rows={mode === 'erqs' ? 4 : 2}
                      value={draftResponses[item.id] || ''}
                      onChange={e => setDraftResponses(prev => ({ ...prev, [item.id]: e.target.value }))}
                      placeholder={paperQuestionsOnly ? 'Write your practice answer here.' : item.solutionOrigin === 'supplied_resource'
                        ? 'Write your practice answer before viewing the supplied solution.'
                        : 'Write your practice answer here before comparing with the official Checking Hints and Model Response...'}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '6px',
                        border: '1px dashed #94a3b8',
                        fontSize: '0.88rem',
                        fontFamily: SANS,
                        background: '#fafafa',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {item.markingNotesHref && item.sourceNote && <p><StructuredContent text={item.sourceNote} /></p>}
                  {item.markingNotesHref && <a href={item.markingNotesHref} target="_blank" rel="noopener noreferrer">Open official checking hints and worked examples (PDF)</a>}
                  {(!item.markingNotesHref || item.modelAnswer) && (!paperQuestionsOnly || item.modelAnswer) && <button
                    type="button"
                    onClick={() => toggleReveal(item.id)}
                    style={{
                      fontFamily: SANS,
                      background: '#f1f5f9',
                      color: '#0b5e4a',
                      border: '1px solid #cbd5e1',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      marginBottom: isOpen ? '0.85rem' : 0,
                    }}
                  >
                    {item.solutionOrigin
                      ? (isOpen ? 'Hide solution' : 'Show solution')
                      : (isOpen ? 'Hide Solution & E-Marking Notes' : 'Show Solution, Rubric & E-Marking Notes')}
                  </button>}

                  {isOpen && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      {item.rubric && item.rubric.length > 0 && (
                        <div style={{ fontFamily: SANS, background: 'var(--card-bg, #f8fafc)', border: '1px solid var(--border-color, #cbd5e1)', borderRadius: '6px', padding: '0.9rem 1.15rem' }}>
                          <div style={{ marginBottom: '0.45rem' }}>
                            <ProvenanceBadge
                              tier={item.solutionOrigin ? 'rise-explanation' : 'official-marking'}
                              label={item.solutionOrigin ? `RISE LEARNER MARKING GUIDANCE · ${item.marks} MARKS` : `OFFICIAL AKU-EB CHECKING HINTS · ${item.marks} MARKS`}
                            />
                          </div>
                          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.86rem', color: 'var(--text-light, #334155)', lineHeight: 1.5 }}>
                            {item.rubric.map((r, rIdx) => (
                              <li key={rIdx}>
                                <MathText text={r.description} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <ProvenanceCallout
                        tier={item.solutionOrigin === 'independently_worked' || item.solutionOrigin === 'project_worked_solution' ? 'rise-worked' : 'rise-explanation'}
                        label={item.solutionOrigin === 'independently_worked' ? 'RISE LEARNER WORKED SOLUTION · OFFICIAL KEY NOT PUBLISHED' : item.solutionOrigin ? 'RISE LEARNER SUPPLEMENTARY WORKED SOLUTION' : 'RISE LEARNER MODEL SOLUTION'}
                      >
                        <div style={{ fontSize: '0.98rem', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
                          <StructuredContent text={item.modelAnswer} />
                          {item.sourceNote && <p><strong>Source correction:</strong> {item.sourceNote}</p>}
                        </div>
                        {item.betterResponse && item.betterResponse !== item.modelAnswer && (
                          <p style={{ fontFamily: SANS, margin: '0.7rem 0 0 0', fontSize: '0.85rem', lineHeight: 1.5 }}>
                            <strong>{item.solutionOrigin === 'project_worked_solution' ? 'What a strong answer includes' : 'Examiner Commentary (Better Responses)'}:</strong> {item.betterResponse}
                          </p>
                        )}
                        {item.betterResponseImage && (
                          <div style={{ marginTop: '0.75rem' }}>
                            <div style={{ marginBottom: '0.3rem' }}>
                              <ProvenanceBadge
                                tier={item.solutionOrigin === 'supplied_resource' ? 'rise-explanation' : 'official-marking'}
                                label={item.solutionOrigin === 'supplied_resource' ? 'DIAGRAM FROM STUDY RESOURCE' : 'OFFICIAL E-MARKING BETTER CANDIDATE SCRIPT'}
                              />
                            </div>
                            <QuestionDiagram
                              src={item.betterResponseImage}
                              alt={item.solutionOrigin === 'supplied_resource' ? `Solution diagram for ${item.questionNumber}` : `Better candidate script for ${item.questionNumber}`}
                            />
                          </div>
                        )}
                      </ProvenanceCallout>

                      {(item.weakerResponse || item.weakerResponseImage) && (
                        <div style={{ fontFamily: SANS, background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '6px', padding: '1.15rem' }}>
                          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#92400e', marginBottom: '0.4rem' }}>
                            ⚠ WEAKER RESPONSE (Common Misconceptions & Lost Marks)
                          </div>
                          {item.weakerResponse && (
                            <div style={{ fontSize: '0.88rem', color: '#78350f', lineHeight: 1.55 }}>
                              <MathText text={item.weakerResponse} />
                            </div>
                          )}
                          {item.weakerResponseImage && (
                            <div style={{ marginTop: '0.75rem' }}>
                              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#92400e', marginBottom: '0.25rem' }}>
                                Authentic E-Marking Weaker Candidate Script:
                              </div>
                              <QuestionDiagram
                                src={item.weakerResponseImage}
                                alt={`Weaker candidate script for ${item.questionNumber}`}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {item.suggestions && (
                        <div style={{ fontFamily: SANS, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.75rem 1rem', fontSize: '0.85rem', color: '#0f766e', display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                          <Lightbulb size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <div>
                            <strong>Examiner Suggestion for Improvement:</strong> {item.suggestions}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* NextStepStrip */}
          <section className={booklet.nextStepStrip} aria-label="Continue studying">
            <h2 className={booklet.nextStepHeading}>Continue Studying</h2>
            <div className={booklet.nextStepLinks}>
              <Link href={baseUrl} className={booklet.nextStepLink}>
                <span>{meta.title} {classDef.roman} Subject Hub</span>
                <ChevronRight size={15} aria-hidden="true" />
              </Link>
              <Link
                href={hasChapterMcqs ? `${baseUrl}/mcqs/chapter-wise/unit-${unit.unitNumber}` : `${baseUrl}/mcqs`}
                className={booklet.nextStepLink}
              >
                <span>Unit {unit.unitNumber} Chapter MCQs</span>
                <ChevronRight size={15} aria-hidden="true" />
              </Link>
              <Link href={`${baseUrl}/pastpapers`} className={booklet.nextStepLink}>
                <span>{meta.title} Past Papers</span>
                <ChevronRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>

        {/* Sticky Question Jump Rail */}
        <aside className={booklet.jumpRail} aria-label="Question jump navigation">
          {items.length > 0 && (
            <div>
              <h2 className={booklet.railHeading}>Questions (1–{items.length})</h2>
              <div className={booklet.jumpGrid} style={{ marginTop: '0.5rem' }}>
                {items.map((item, idx) => (
                  <a
                    key={item.id}
                    href={`#unit-q-${idx + 1}`}
                    className={booklet.jumpBtn}
                    aria-label={`Jump to question ${idx + 1}`}
                  >
                    {idx + 1}
                  </a>
                ))}
              </div>
            </div>
          )}
          <div className={booklet.railMeta}>
            <div><strong>Unit:</strong> {unit.unitNumber}. {unit.name}</div>
            <div><strong>Section:</strong> {sectionInfo.kind}s</div>
            <div><strong>Items:</strong> {items.length}{allItemsHaveMarks ? ` · ${totalMarks} Marks` : ''}</div>
          </div>
        </aside>
      </div>
    </div>
  );
}
