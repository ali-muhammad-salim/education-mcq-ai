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
import { ProvenanceBadge } from '@/components/ProvenanceBadge';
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
      if (window.location.hash === '#practical-list') {
        const el = document.getElementById('practical-list');
        if (el instanceof HTMLDetailsElement) {
          el.open = true;
          requestAnimationFrame(() => scrollAndPulse('practical-list', 'start'));
        }
        return;
      }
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
            <summary>
              <span>Scheme of Assessment — {classDef.name}</span>
              <span className={styles.schemeSummaryRight}>
                <span className={styles.schemeSummaryMeta}>100 Marks Total</span>
                <ChevronDown size={18} className={styles.schemeChevron} aria-hidden="true" />
              </span>
            </summary>
            <div className={styles.schemeContent}>
              <ProvenanceBadge
                tier="official-paper"
                label="OFFICIAL AKU-EB SCHEME OF ASSESSMENT"
                board={board.shortCode}
                classLabel={classDef.name}
                subject={meta.title}
                officialHref={`${pdfUrl}#page=${chemistryAssessment.assessmentPage}`}
                officialLinkLabel={`Official Table (PDF p. ${chemistryAssessment.assessmentPage})`}
              />
              <div className={styles.academicTableWrap}>
                <table className={styles.academicTable} aria-label={`Paper structure for ${classDef.name} ${meta.title}`}>
                  <thead>
                    <tr>
                      <th>Component</th>
                      <th>Format &amp; Question Distribution</th>
                      <th style={{ textAlign: 'right' }}>Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Paper I (Theory — Objective)</strong></td>
                      <td>50 Multiple Choice Questions (MCQs)</td>
                      <td className={styles.numCell}>50</td>
                    </tr>
                    <tr>
                      <td><strong>Paper II (Theory — Subjective)</strong></td>
                      <td>21 CRQ marks + 14 ERQ marks</td>
                      <td className={styles.numCell}>35</td>
                    </tr>
                    <tr>
                      <td><strong>Paper III (Practical)</strong></td>
                      <td>Practical examination &amp; endorsed journal</td>
                      <td className={styles.numCell}>15</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className={styles.totalRow}>
                      <td colSpan={2}>Total Marks ({classDef.name})</td>
                      <td className={styles.numCell}>100</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                <a className={styles.officialPdfLink} href={`${pdfUrl}#page=${chemistryAssessment.assessmentPage}`} target="_blank" rel="noopener noreferrer">
                  <Download size={15} aria-hidden="true" />
                  <span>Open Official Chapter Marks (PDF p. {chemistryAssessment.assessmentPage})</span>
                </a>
                <Link className={styles.officialPdfLink} href={`${baseUrl}/practicals`}>
                  <span>Open Practical Model Paper &amp; Activities</span>
                </Link>
              </div>
            </div>
          </details>
        </>
      )}
      {mathematicsAssessment && (
        <>
          <p>2025 syllabus · Examined from the {mathematicsAssessment.firstExam} annual session.</p>
          <details className={styles.scheme}>
            <summary>
              <span>Scheme of Assessment — {classDef.name}</span>
              <span className={styles.schemeSummaryRight}>
                <span className={styles.schemeSummaryMeta}>100 Marks Total</span>
                <ChevronDown size={18} className={styles.schemeChevron} aria-hidden="true" />
              </span>
            </summary>
            <div className={styles.schemeContent}>
              <ProvenanceBadge
                tier="official-paper"
                label="OFFICIAL AKU-EB SCHEME OF ASSESSMENT"
                board={board.shortCode}
                classLabel={classDef.name}
                subject={meta.title}
                officialHref={`${pdfUrl}#page=${mathematicsAssessment.page}`}
                officialLinkLabel={`Official Table (PDF p. ${mathematicsAssessment.page})`}
              />
              <div className={styles.academicTableWrap}>
                <table className={styles.academicTable} aria-label={`Paper structure for ${classDef.name} ${meta.title}`}>
                  <thead>
                    <tr>
                      <th>Component</th>
                      <th>Format &amp; Question Distribution</th>
                      <th style={{ textAlign: 'right' }}>Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Paper I (Theory — Objective)</strong></td>
                      <td>50 Multiple Choice Questions (MCQs)</td>
                      <td className={styles.numCell}>50</td>
                    </tr>
                    <tr>
                      <td><strong>Paper II (Theory — Subjective)</strong></td>
                      <td>Constructed Response Questions (CRQs)</td>
                      <td className={styles.numCell}>50</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className={styles.totalRow}>
                      <td colSpan={2}>Total Marks ({classDef.name})</td>
                      <td className={styles.numCell}>100</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className={styles.cognitiveStrip}>
                <strong>Cognitive Domain Distribution:</strong>
                <span>R 0–10% · U 30–50% · A and beyond 40–60%</span>
              </div>
              <a className={styles.officialPdfLink} href={`${pdfUrl}#page=${mathematicsAssessment.page}`} target="_blank" rel="noopener noreferrer">
                <Download size={15} aria-hidden="true" />
                <span>Open Official Chapter Marks &amp; Choices (PDF p. {mathematicsAssessment.page})</span>
              </a>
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

      {/* Exam Specification Summary Bar & Practical Activities (Publication-Grade Ruled Tables) */}
      {sections ? (
        (() => {
          const totalMarks = sections.paperI + sections.paperII + sections.paperIII;
          const erqTotal = sections.erqPairs.length * sections.erqMarks;
          const crqTotal = sections.paperII - erqTotal;
          const hasErqs = erqTotal > 0;
          const hasPracticals = sections.paperIII > 0 || Boolean(practicals?.length);
          const isHsscLevel = classDef.level >= 11;
          const hasChemicals = Boolean(
            practicals?.some(
              item => 'chemicals' in item && typeof item.chemicals === 'string' && item.chemicals.trim() && item.chemicals.trim() !== '-'
            )
          );
          const findErqPair = (chapterNum: number) =>
            sections.erqPairs.find(pair => pair.includes(chapterNum));

          return (
            <>
              <details className={styles.scheme}>
                <summary>
                  <span>Scheme of Assessment — {classDef.name}</span>
                  <span className={styles.schemeSummaryRight}>
                    <span className={styles.schemeSummaryMeta}>{totalMarks} Marks Total</span>
                    <ChevronDown size={18} className={styles.schemeChevron} aria-hidden="true" />
                  </span>
                </summary>
                <div className={styles.schemeContent}>
                  <ProvenanceBadge
                    tier="official-paper"
                    label="OFFICIAL AKU-EB SCHEME OF ASSESSMENT"
                    board={board.shortCode}
                    classLabel={classDef.name}
                    subject={meta.title}
                    officialHref={`${sections.original}#page=${sections.assessmentPage}`}
                    officialLinkLabel={`Official Table (PDF p. ${sections.assessmentPage})`}
                  />

                  {/* Paper Structure Summary Table */}
                  <div>
                    <h2 className={styles.schemeSubheading}>Examination Paper Structure</h2>
                    <div className={styles.academicTableWrap}>
                      <table className={styles.academicTable} aria-label="Paper structure summary">
                        <thead>
                          <tr>
                            <th>Component</th>
                            <th>Format &amp; Question Distribution</th>
                            <th>Duration</th>
                            <th style={{ textAlign: 'right' }}>Marks</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td><strong>Paper I (Theory — Objective)</strong></td>
                            <td>{sections.paperI} Multiple Choice Questions (MCQs)</td>
                            <td>{isHsscLevel ? '75 minutes' : !hasPracticals ? '75 minutes' : '70 minutes'}</td>
                            <td className={styles.numCell}>{sections.paperI}</td>
                          </tr>
                          <tr>
                            <td><strong>Paper II (Theory — Subjective)</strong></td>
                            <td>
                              {hasErqs
                                ? `CRQs (${crqTotal} marks) + ${sections.erqPairs.length} ERQs (${erqTotal} marks · choose 1 from each pair)`
                                : `Constructed Response Questions (CRQs — ${crqTotal} marks)`}
                            </td>
                            <td>{isHsscLevel ? '125 minutes' : !hasPracticals ? '105 minutes' : '110 minutes'}</td>
                            <td className={styles.numCell}>{sections.paperII}</td>
                          </tr>
                          {sections.paperIII > 0 && (
                            <tr>
                              <td><strong>Paper III (Practical)</strong></td>
                              <td>Practical assessment &amp; school-endorsed practical journal/portfolio</td>
                              <td>Assessed separately</td>
                              <td className={styles.numCell}>{sections.paperIII}</td>
                            </tr>
                          )}
                        </tbody>
                        <tfoot>
                          <tr className={styles.totalRow}>
                            <td colSpan={3}>Total Marks ({classDef.name})</td>
                            <td className={styles.numCell}>{totalMarks}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* Cognitive Domain Weightage */}
                  <div className={styles.cognitiveStrip}>
                    <strong>Cognitive Domain Distribution:</strong>
                    <span>{sections.cognitiveWeight}</span>
                  </div>

                  {/* Topic-Wise Marks Distribution Table (Official Table 1 / Table 2 format) */}
                  <div>
                    <h2 className={styles.schemeSubheading}>Topic-Wise Marks Distribution</h2>
                    <div className={styles.academicTableWrap}>
                      <table className={styles.academicTable} aria-label="Topic-wise marks distribution">
                        <thead>
                          <tr>
                            <th style={{ textAlign: 'center', width: '76px' }}>Topic</th>
                            <th>Topic Name</th>
                            <th style={{ textAlign: 'right' }}>MCQs</th>
                            <th style={{ textAlign: 'right' }}>CRQs</th>
                            {hasErqs && <th>ERQs (Choice Pairs)</th>}
                            <th style={{ textAlign: 'right' }}>Topic Marks{hasErqs ? '*' : ''}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sections.chapters.map(chapter => {
                            const unitName = units.find(unit => unit.unitNumber === chapter.number)?.name || `Topic ${chapter.number}`;
                            const isFormativeOnly = Boolean(
                              (computerScienceSections && classDef.level === 11 && chapter.number === 8) ||
                              (!hasPracticals && !hasErqs && chapter.mcqs === 0 && chapter.crqMarks === 0)
                            );
                            const pair = findErqPair(chapter.number);
                            const crqCount = chapter.crqMarks
                              ? (computerScienceSections || meta.slug === 'computer-science' ? Math.max(1, Math.round(chapter.crqMarks / 3)) : 1)
                              : 0;
                            const topicTotal = isFormativeOnly
                              ? 0
                              : chapter.mcqs + chapter.crqMarks + (pair ? sections.erqMarks : 0);

                            return (
                              <tr key={chapter.number}>
                                <td className={styles.centerCell}>{chapter.number}</td>
                                <td>
                                  <button
                                    type="button"
                                    className={styles.topicLink}
                                    onClick={() => jumpToUnit(chapter.number)}
                                  >
                                    {unitName}
                                  </button>
                                </td>
                                <td className={styles.numCell}>{isFormativeOnly ? 'FA' : (chapter.mcqs || '—')}</td>
                                <td className={styles.numCell}>
                                  {isFormativeOnly ? 'FA' : (chapter.crqMarks ? `${chapter.crqMarks} (${crqCount} CRQ)` : '—')}
                                </td>
                                {hasErqs && (
                                  <td>
                                    {pair ? (
                                      <span className={styles.erqBadge}>
                                        {sections.erqMarks} Marks ·{' '}
                                        {pair.length === 1 || pair[0] === pair[1]
                                          ? `Choose 1 of 2 (Topic ${pair[0]})`
                                          : `Choose 1 of 2 (Topic ${pair[0]} or ${pair[1]})`}
                                      </span>
                                    ) : (
                                      '—'
                                    )}
                                  </td>
                                )}
                                <td className={styles.numCell}>{isFormativeOnly ? 'FA' : topicTotal}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className={styles.subtotalRow}>
                            <td colSpan={2}>Theory Total (Paper I + Paper II)</td>
                            <td className={styles.numCell}>{sections.paperI}</td>
                            <td className={styles.numCell}>{crqTotal}</td>
                            {hasErqs && <td>{erqTotal} Marks ({sections.erqPairs.length} ERQs)</td>}
                            <td className={styles.numCell}>{sections.paperI + sections.paperII}</td>
                          </tr>
                          {sections.paperIII > 0 && (
                            <tr className={styles.subtotalRow}>
                              <td colSpan={hasErqs ? 5 : 4}>Practical (Paper III)</td>
                              <td className={styles.numCell}>{sections.paperIII}</td>
                            </tr>
                          )}
                          <tr className={styles.totalRow}>
                            <td colSpan={hasErqs ? 5 : 4}>Grand Total ({classDef.name})</td>
                            <td className={styles.numCell}>{totalMarks}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {hasErqs && (
                    <p className={styles.schemeFootnote}>
                      *ERQ choice pairs share one {sections.erqMarks}-mark question (candidates choose ONE from TWO in each pair: {sections.erqPairs.map(pair => pair.length === 1 || pair[0] === pair[1] ? `two alternatives from Topic ${pair[0]}` : `Topic ${pair[0]} or Topic ${pair[1]}`).join('; ')}), so individual topic maximums include the optional ERQ while the Theory Total counts each ERQ pair once.
                    </p>
                  )}

                  <a
                    className={styles.officialPdfLink}
                    href={`${sections.original}#page=${sections.assessmentPage}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>Open Official Assessment Table (PDF p. {sections.assessmentPage})</span>
                  </a>
                </div>
              </details>

              {hasPracticals && (
              <details id="practical-list" className={styles.scheme} style={{ scrollMarginTop: '96px' }}>
                <summary>
                  <span>List of Practical Activities — {classDef.name}</span>
                  <span className={styles.schemeSummaryRight}>
                    <span className={styles.schemeSummaryMeta}>
                      {practicals?.length ? `${practicals.length} Practicals · ` : ''}{sections.paperIII} Marks
                    </span>
                    <ChevronDown size={18} className={styles.schemeChevron} aria-hidden="true" />
                  </span>
                </summary>
                <div className={styles.schemeContent}>
                  <ProvenanceBadge
                    tier="official-paper"
                    label="OFFICIAL AKU-EB PRACTICAL LIST"
                    board={board.shortCode}
                    classLabel={classDef.name}
                    subject={meta.title}
                    officialHref={`${sections.original}#page=${sections.practicalPage}`}
                    officialLinkLabel={`Official Practicals (PDF p. ${sections.practicalPage})`}
                  />
                  <p className={styles.schemeLead}>
                    Paper III ({sections.paperIII} marks) is assessed separately. Candidates must bring their practical journal or portfolio endorsed by their school.
                  </p>
                  {practicals?.length ? (
                    <div className={styles.academicTableWrap}>
                      <table className={styles.academicTable} aria-label={`Practical activities for ${classDef.name} ${meta.title}`}>
                        <thead>
                          <tr>
                            <th style={{ textAlign: 'center', width: '64px' }}>S. No.</th>
                            <th style={{ width: '175px' }}>Topic</th>
                            <th>Topic-Wise Practical Activity</th>
                            <th>Required Apparatus</th>
                            {hasChemicals && <th>Chemicals</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {practicals.map(item => {
                            const unitName = units.find(unit => unit.unitNumber === item.chapter)?.name;
                            const chemicalsText =
                              'chemicals' in item && typeof item.chemicals === 'string' && item.chemicals.trim() && item.chemicals.trim() !== '-'
                                ? item.chemicals
                                : '—';
                            return (
                              <tr key={item.number} id={`practical-${item.number}`}>
                                <td className={styles.centerCell}>{item.number}</td>
                                <td>
                                  <button
                                    type="button"
                                    className={styles.topicLink}
                                    onClick={() => jumpToUnit(item.chapter)}
                                  >
                                    <span className={styles.topicChip}>Topic {item.chapter}</span>
                                  </button>
                                  {unitName && (
                                    <div style={{ fontSize: '0.76rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
                                      {unitName}
                                    </div>
                                  )}
                                </td>
                                <td className={styles.practicalTitle}>{item.activity}</td>
                                <td className={styles.apparatusCell}>{item.apparatus || '—'}</td>
                                {hasChemicals && <td className={styles.apparatusCell}>{chemicalsText}</td>}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  <a
                    className={styles.officialPdfLink}
                    href={`${sections.original}#page=${sections.practicalPage}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>Open Official Practical Activities (PDF p. {sections.practicalPage})</span>
                  </a>
                </div>
              </details>
              )}
            </>
          );
        })()
      ) : hasExamSpecs && (
        <details className={styles.scheme}>
          <summary>
            <span>Scheme of Assessment — {classDef.name}</span>
            <span className={styles.schemeSummaryRight}>
              <span className={styles.schemeSummaryMeta}>75 Marks Total</span>
              <ChevronDown size={18} className={styles.schemeChevron} aria-hidden="true" />
            </span>
          </summary>
          <div className={styles.schemeContent}>
            <div className={styles.academicTableWrap}>
              <table className={styles.academicTable} aria-label="Topic-wise exam specifications">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'center', width: '76px' }}>Topic</th>
                    <th>Topic Name</th>
                    <th style={{ textAlign: 'right' }}>MCQs</th>
                    <th style={{ textAlign: 'right' }}>CRQs</th>
                    <th>ERQ Group</th>
                  </tr>
                </thead>
                <tbody>
                  {units.map((unit: any) => (
                    <tr key={unit.unitNumber}>
                      <td className={styles.centerCell}>{unit.unitNumber}</td>
                      <td>
                        <button type="button" className={styles.topicLink} onClick={() => jumpToUnit(unit.unitNumber)}>
                          {unit.name}
                        </button>
                      </td>
                      <td className={styles.numCell}>{unit.examSpec?.mcqs ?? '—'}</td>
                      <td className={styles.numCell}>
                        {unit.examSpec?.crqs ? `${unit.examSpec.crqMarks} (${unit.examSpec.crqs} CRQ)` : '—'}
                      </td>
                      <td>{unit.examSpec?.erqGroup ? <span className={styles.erqBadge}>{unit.examSpec.erqGroup}</span> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
