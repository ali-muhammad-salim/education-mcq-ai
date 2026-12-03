'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Search, Download, ChevronDown, ChevronUp,
  ArrowLeft, ListChecks
} from 'lucide-react';
import type { BoardInfo, ClassDefinition } from '@/lib/boardCatalog';
import { filterSyllabus, syllabusLevel, syllabusDisplayText } from '@/lib/syllabusPresentation';
import StructuredContent from '@/components/StructuredContent';
import { SubjectMeta } from '@/lib/subjectMetadata';
import { scrollAndPulse } from '@/lib/anchorPulse';
import type { hsscComputerScienceSections } from "@/lib/hsscComputerScienceSyllabus";
import type { physicsSyllabusSections } from '@/lib/physicsSyllabusSections';
import type { sscBiologySyllabus } from '@/lib/sscBiologySyllabus';
import type { hsscBiologySyllabus } from '@/lib/hsscBiologySyllabus';
import type { sscChemistryIxSections } from '@/lib/sscChemistrySyllabus';
import styles from './SyllabusClient.module.css';

interface Props {
  board: BoardInfo;
  classDef: ClassDefinition;
  meta: SubjectMeta;
  baseUrl: string;
  units: any[];
  originalUrl?: string;
  physicsSections?: ReturnType<typeof physicsSyllabusSections>;
  computerScienceSections?: ReturnType<typeof hsscComputerScienceSections>;
  biologySections?: ReturnType<typeof sscBiologySyllabus>;
  seniorBiologySections?: ReturnType<typeof hsscBiologySyllabus>;
  chemistrySections?: typeof sscChemistryIxSections | null;
  chemistryAssessment?: { firstExam: number; assessmentPage: number; practicalPage: number } | null;
  mathematicsAssessment?: { firstExam: number; page: number };
}

function outcomeAnchor(subject: string, grade: number, slo: { code: string; cognitiveLevel: string }) {
  return subject === 'biology' && grade === 10 && slo.code === '16.2.4' && slo.cognitiveLevel === 'U'
    ? '16.2.4-U' : slo.code;
}

export default function SyllabusClient({ board, classDef, meta, baseUrl, units, originalUrl, physicsSections, biologySections, seniorBiologySections, computerScienceSections, chemistrySections, mathematicsAssessment, chemistryAssessment }: Props) {
  const sections = physicsSections ?? biologySections ?? seniorBiologySections ?? computerScienceSections ?? chemistrySections;
  const practicals = seniorBiologySections?.practicals ?? physicsSections?.practicals ?? computerScienceSections?.practicals ?? chemistrySections?.practicals;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUnit, setSelectedUnit] = useState<number | 'all'>('all');
  const [cognitiveFilter, setCognitiveFilter] = useState<'all' | 'R' | 'U' | 'A' | 'An' | 'E' | 'C' | 'FA'>('all');
  const [expandedUnits, setExpandedUnits] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const followHash = () => {
      const practicalMatch = window.location.hash.match(/^#practical-(\d+)$/);
      if (practicalMatch && seniorBiologySections) {
        const target = document.getElementById(`practical-${practicalMatch[1]}`);
        const details = target?.closest('details');
        if (details) {
          details.open = true;
          requestAnimationFrame(() => scrollAndPulse(target!.id, 'center'));
        }
        return;
      }
      const unitMatch = window.location.hash.match(/^#unit-(\d+)$/);
      if (unitMatch) {
        const unitNumber = Number(unitMatch[1]);
        setExpandedUnits(old => ({ ...old, [unitNumber]: true }));
        setSelectedUnit('all');
        setSearchQuery('');
        setCognitiveFilter('all');
        requestAnimationFrame(() => scrollAndPulse(`unit-${unitNumber}`, 'start'));
        return;
      }
      const code = decodeURIComponent(window.location.hash.replace('#slo-', ''));
      if (!code) return;
      const unit = units.find(u => u.subtopics.some((t: any) => t.slos.some((o: any) => outcomeAnchor(meta.slug, classDef.level, o) === code)));
      if (unit) {
        setExpandedUnits(old => ({ ...old, [unit.unitNumber]: true }));
        setSelectedUnit('all');
        setSearchQuery('');
        setCognitiveFilter('all');
        requestAnimationFrame(() => scrollAndPulse('slo-' + code, 'center'));
      }
    };
    followHash();
    window.addEventListener('hashchange', followHash);
    return () => window.removeEventListener('hashchange', followHash);
  }, [units, meta.slug, classDef.level, seniorBiologySections]);

  const toggleUnit = (uNum: number) => {
    setExpandedUnits(prev => ({ ...prev, [uNum]: prev[uNum] === false }));
  };

  const jumpToUnit = (unitNumber: number) => {
    setSelectedUnit('all');
    setSearchQuery('');
    setCognitiveFilter('all');
    setExpandedUnits(old => ({ ...old, [unitNumber]: true }));
    window.history.replaceState(null, '', `#unit-${unitNumber}`);
    requestAnimationFrame(() => document.getElementById(`unit-${unitNumber}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const filteredUnits = filterSyllabus(units, searchQuery, cognitiveFilter, selectedUnit);

  const isCS = meta.slug === 'computer-science';
  const supportsChapterMcqs =
    (meta.slug === 'physics' || meta.slug === 'computer-science' || meta.slug === 'chemistry') &&
    (classDef.roman === 'IX' || classDef.roman === 'X');
  const hsscChapterPractice = Boolean(physicsSections?.firstExam || seniorBiologySections || mathematicsAssessment || chemistryAssessment);
  const pdfUrl = originalUrl || (isCS
    ? (classDef.roman === 'IX'
      ? '/materials/ssc/computer-science/ssc-1/computer-science-ssc-i-syllabus-grade-9-dedicated.pdf'
      : '/materials/ssc/computer-science/ssc-2/computer-science-ssc-ii-syllabus-grade-10-dedicated.pdf')
    : (classDef.roman === 'IX'
      ? '/materials/ssc/physics/ssc-1/physics-ssc-i-syllabus-grade-9-dedicated.pdf'
      : '/materials/ssc/physics/ssc-2/physics-ssc-ii-syllabus-grade-10-dedicated.pdf'));

  const hasExamSpecs = units.some(u => u.examSpec);
  const cognitiveOptions = [
    { id: 'all', label: 'All Cognitive Levels' },
    { id: 'R', label: 'Remembering (R)' },
    { id: 'U', label: 'Understanding (U)' },
    { id: 'A', label: 'Application (A)' },
    { id: 'An', label: 'Analysing (An)' },
    { id: 'E', label: 'Evaluation (E)' },
    ...(units.some(u => u.subtopics.some((t: any) => t.slos.some((s: any) => s.cognitiveLevel === 'C'))) ? [{ id: 'C', label: 'Creating (C)' }] : []),
    { id: 'FA', label: 'Formative Assessment (FA)' }
  ];

  return (
    <div>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>{board.name} · {classDef.name}</span>
          <h1>{meta.title} syllabus</h1>
        </div>
        <div className={styles.headerLinks}>
          <Link href={baseUrl}><ArrowLeft size={15} /> Subject hub</Link>
          <a href={pdfUrl} target="_blank" rel="noopener noreferrer"><Download size={15} /> Syllabus PDF</a>
        </div>
      </header>

      {sections?.firstExam && <p>2025 syllabus · Examined from the {sections.firstExam} annual session.</p>}
      {chemistryAssessment && (
        <>
          <p>2025 syllabus · Examined from the {chemistryAssessment.firstExam} annual session.</p>
          <details className={styles.scheme}>
            <summary>Scheme of assessment — {classDef.name} (100 marks)</summary>
            <div className={styles.schemeContent}>
              <div className={styles.schemeFacts}>
                <span>Paper I <strong>50 MCQs · 50 marks</strong></span>
                <span>Paper II <strong>21 CRQ marks · 14 ERQ marks</strong></span>
                <span>Paper III <strong>Practical · 15 marks</strong></span>
              </div>
              <a href={pdfUrl + '#page=' + chemistryAssessment.assessmentPage}>Open the official chapter marks (PDF)</a>
              <a href={baseUrl + '/practicals'}>Open the practical model paper and activities</a>
            </div>
          </details>
        </>
      )}
      {mathematicsAssessment && (
        <>
          <p>2025 syllabus · Examined from the {mathematicsAssessment.firstExam} annual session.</p>
          <details className={styles.scheme}>
            <summary>Scheme of Assessment — {classDef.name} (100 marks)</summary>
            <div className={styles.schemeContent}>
              <div className={styles.schemeFacts}>
                <span>Paper I <strong>50 MCQs · 50 marks</strong></span>
                <span>Paper II <strong>CRQs · 50 marks</strong></span>
                <span>Cognitive weightage <strong>Remember 0–10% · Understand 30–50% · Apply &amp; beyond 40–60%</strong></span>
              </div>
              <a href={pdfUrl + '#page=' + mathematicsAssessment.page} target="_blank" rel="noopener noreferrer">Open the official chapter marks and question choices (PDF)</a>
            </div>
          </details>
        </>
      )}

      <div className={styles.searchBar}>
        <label className={styles.searchField}>
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search syllabus"
            placeholder="Search chapters or SLOs"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </label>
        <label className={styles.mobileFilter}>
          Cognitive level
          <select value={cognitiveFilter} onChange={e => setCognitiveFilter(e.target.value as typeof cognitiveFilter)}>
            {cognitiveOptions.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
      </div>

      <nav className={styles.chapterBar} aria-label="Syllabus chapters">
        <strong>Chapters</strong>
        <div className={styles.chapterScroller}>
          {units.map((unit: any) => (
            <button key={unit.unitNumber} type="button" onClick={() => jumpToUnit(unit.unitNumber)}>
              {unit.unitNumber}. {unit.name}
            </button>
          ))}
        </div>
      </nav>

      <div className={styles.levelGuide} aria-label="Cognitive level abbreviations">
        <strong>Cognitive levels</strong>
        <span><b>R</b> Remembering</span><span><b>U</b> Understanding</span>
        <span><b>A</b> Application</span><span><b>An</b> Analysing</span>
        <span><b>E</b> Evaluation</span><span><b>FA</b> Formative Assessment</span>
        {cognitiveOptions.some(option => option.id === 'C') && <span><b>C</b> Creating</span>}
      </div>

      {/* Exam Specification Summary Bar (when available) */}
      {sections ? (
        <>
          <details className={styles.scheme}>
            <summary>Scheme of Assessment — {classDef.name} ({sections.paperI + sections.paperII + sections.paperIII} marks)</summary>
            <div className={styles.schemeContent}>
              <div className={styles.schemeFacts}>
                <span>Paper I <strong>{sections.paperI} MCQs · {sections.paperI} marks</strong></span>
                <span>Paper II <strong>CRQs {sections.paperII - 2 * sections.erqMarks} + ERQs {2 * sections.erqMarks} · {sections.paperII} marks</strong></span>
                <span>Paper III <strong>Practical · {sections.paperIII} marks</strong></span>
                <span>Cognitive weightage <strong>{sections.cognitiveWeight}</strong></span>
              </div>
              <div className={styles.schemeTopics} aria-label="Chapter question allocation">
                {sections.chapters.map(chapter => (
                  <div key={chapter.number}>
                    <strong>{chapter.number}. {units.find(unit => unit.unitNumber === chapter.number)?.name}</strong>
                    <span>{computerScienceSections && classDef.level === 11 && chapter.number === 8 ? 'Formative assessment' : `${chapter.mcqs} MCQs`}{chapter.crqMarks ? ` · ${computerScienceSections ? chapter.crqMarks / 3 : 1} CRQ(s) (${chapter.crqMarks} marks)` : ''}</span>
                  </div>
                ))}
              </div>
              <p><strong>ERQs:</strong> Choose one question from each pair, worth {sections.erqMarks} marks each. Chapter pairs: {sections.erqPairs.map(pair => pair[0] === pair[1] ? `two alternatives from chapter ${pair[0]}` : pair.join(' or ')).join('; ')}.</p>
              <a href={sections.original + '#page=' + sections.assessmentPage} target="_blank" rel="noopener noreferrer">Open the official assessment table (PDF)</a>
            </div>
          </details>
          <details className={styles.scheme}>
            <summary>Practical Activities — {classDef.name} ({sections.paperIII} marks)</summary>
            <div className={styles.schemeContent}>
              <p>Paper III is assessed separately. Bring your practical journal or portfolio, endorsed by your school.</p>
              {practicals?.length ? <ol className={styles.practicalList}>
                {practicals.map(item => (
                  <li key={item.number} id={seniorBiologySections ? `practical-${item.number}` : undefined}>
                    <p><strong>Chapter {item.chapter}:</strong> {item.activity}</p>
                    {item.apparatus && <p><strong>Apparatus:</strong> {item.apparatus}</p>}
                    {'chemicals' in item && typeof item.chemicals === 'string' && item.chemicals && item.chemicals !== '-' && <p><strong>Chemicals:</strong> {item.chemicals}</p>}
                  </li>
                ))}
              </ol> : null}
              <a href={sections.original + '#page=' + sections.practicalPage} target="_blank" rel="noopener noreferrer">Open the official practical activities (PDF)</a>
            </div>
          </details>
        </>
      ) : hasExamSpecs && (
        <details className={styles.scheme}>
          <summary>Scheme of Assessment — {classDef.name} (75 marks)</summary>
          <div className={styles.schemeContent}>
            <div className={styles.schemeFacts}>
              <span>Theory I <strong>40 MCQs · 40 marks</strong></span>
              <span>Theory II <strong>CRQs 13 + ERQs 12 · 25 marks</strong></span>
              <span>Practical III <strong>10 marks</strong></span>
              <span>Cognitive weightage <strong>Remember 0–10% · Understand 30–50% · Apply &amp; beyond 40–60%</strong></span>
            </div>
            <div className={styles.schemeTopics} aria-label="Chapter question allocation">
              {units.map((unit: any) => (
                <div key={unit.unitNumber}>
                  <strong>{unit.unitNumber}. {unit.name}</strong>
                  <span>
                    {unit.examSpec?.mcqs ?? '—'} MCQs
                    {unit.examSpec?.crqs ? ` · ${unit.examSpec.crqs} CRQ (${unit.examSpec.crqMarks}m)` : ''}
                    {unit.examSpec?.erqGroup ? ` · ERQ: ${unit.examSpec.erqGroup}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </details>
      )}

      {/* Units Listing */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {filteredUnits.map((unit: any) => {
          const isExpanded = expandedUnits[unit.unitNumber] !== false;
          return (
            <div
              key={unit.unitNumber}
              id={`unit-${unit.unitNumber}`}
              className={styles.unit}
              style={{
                background: '#ffffff',
                border: '1.5px solid #dce5e1',
                borderRadius: '14px',
                overflow: 'hidden',
                boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
              }}
            >
              {/* Unit Header */}
              <div className={styles.unitHeader}>
                <button
                  className={styles.unitToggle}
                  aria-expanded={isExpanded}
                  onClick={() => toggleUnit(unit.unitNumber)}
                >
                  <span className={styles.unitToggleTitle}>
                    <span style={{
                      background: '#0b5e4a',
                      color: '#ffffff',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 800
                    }}>
                      Unit {unit.unitNumber}
                    </span>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#1a2e26', margin: 0 }}>
                      {unit.name}
                    </h3>
                  </span>
                  {isExpanded ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
                </button>
                {(supportsChapterMcqs || hsscChapterPractice) && (
                  <Link
                    href={hsscChapterPractice ? `${baseUrl}/mcqs/chapter-wise/${unit.unitNumber}` : `${baseUrl}/mcqs/chapter-wise?unit=${unit.unitNumber}`}
                    className={styles.chapterQuiz}
                    aria-label={`Open chapter practice for Unit ${unit.unitNumber}: ${unit.name}`}
                  >
                    <ListChecks size={15} aria-hidden="true" />
                    {hsscChapterPractice ? <span>{mathematicsAssessment || chemistryAssessment ? 'MCQs' : 'Model questions'}</span> : <span>MCQs<span className={styles.chapterQuizWord}> Quiz</span></span>}
                  </Link>
                )}
              </div>

              {/* Subtopics & SLOs Table */}
              {isExpanded && (
                <div style={{ padding: '1.5rem' }}>
                  {unit.subtopics && unit.subtopics.map((subtopic: any, sIdx: number) => (
                    <div key={sIdx} style={{ marginBottom: '1.25rem' }}>
                      <h4 style={{ fontSize: '1rem', fontWeight: 700, color: '#0b5e4a', margin: '0 0 0.6rem 0' }}>
                        {subtopic.name}
                      </h4>

                      <div className={styles.tableWrap}>
                        <table
                          className={styles.sloTable}
                          tabIndex={0}
                          aria-label="Learning outcomes"
                          style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}
                        >
                          <thead>
                            <tr style={{ background: '#f0f5f2', borderBottom: '2px solid #dce5e1', textAlign: 'left' }}>
                              <th style={{ padding: '8px 12px', width: '120px', color: '#0b5e4a', fontWeight: 800 }}>SLO Code</th>
                              <th style={{ padding: '8px 12px', color: '#0b5e4a', fontWeight: 800 }}>Student Learning Outcome</th>
                              <th style={{ padding: '8px 12px', width: '90px', color: '#0b5e4a', fontWeight: 800, textAlign: 'center' }}>Level</th>
                            </tr>
                          </thead>
                          <tbody>
                            {subtopic.slos && subtopic.slos.map((slo: any, sloIdx: number) => {
                              const lv = syllabusLevel(slo.cognitiveLevel) || slo.cognitiveShort || slo.cognitiveLevel;
                              return (
                                <tr id={"slo-" + outcomeAnchor(meta.slug, classDef.level, slo)} key={sloIdx} style={{ borderBottom: '1px solid #f0f4f2' }}>
                                  <td style={{ padding: '8px 12px', fontWeight: 700, color: 'var(--text-color)', fontFamily: 'monospace' }}>
                                    {slo.code}
                                  </td>
                                  <td style={{ padding: '8px 12px', color: 'var(--text-color)', lineHeight: 1.5 }}>
                                    {slo.sourceImage ? (
                                      <a href={pdfUrl + '#page=' + slo.sourcePage} target="_blank" rel="noopener noreferrer">
                                        {/* Render the original formula layout at a readable width on small screens. */}
                                        <img src={slo.sourceImage} alt={slo.description} loading="lazy" style={{ display: 'block', width: 'min(100%, 29rem)', height: 'auto' }} />
                                      </a>
                                    ) : <StructuredContent text={syllabusDisplayText(slo.description, meta.slug)} />}
                                    {slo.isPractical && (
                                      <span style={{
                                        marginLeft: '8px',
                                        background: '#ede9fe',
                                        color: '#5b21b6',
                                        padding: '1px 6px',
                                        borderRadius: '4px',
                                        fontSize: '0.7rem',
                                        fontWeight: 700
                                      }}>
                                        Practical Lab
                                      </span>
                                    )}
                                  </td>
                                  <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                                    <span style={{
                                      background:
                                        lv === 'R' ? '#fef3c7' :
                                        lv === 'U' ? '#e0f2fe' :
                                        lv === 'FA' ? '#f3e8ff' :
                                        lv === 'E' || lv === 'An' ? '#fce7f3' : '#dcfce7',
                                      color:
                                        lv === 'R' ? '#92400e' :
                                        lv === 'U' ? '#0369a1' :
                                        lv === 'FA' ? '#6b21a8' :
                                        lv === 'E' || lv === 'An' ? '#9d174d' : '#15803d',
                                      padding: '2px 8px',
                                      borderRadius: '4px',
                                      fontSize: '0.75rem',
                                      fontWeight: 800
                                    }}>
                                      {lv}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
