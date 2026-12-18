'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Award, CheckCircle2, XCircle, AlertCircle,
  HelpCircle, Sparkles, BookOpen, Clock, Download, ChevronRight, Check, Eye, EyeOff,
  ShieldCheck, AlertTriangle, Lightbulb, CheckSquare, Edit3, ArrowLeft
} from 'lucide-react';
import MathText from '@/components/MathText';
import StructuredContent, { QuestionOptionContent } from '@/components/StructuredContent';
import QuestionDiagram from '@/components/QuestionDiagram';
import { resolveQuestionDiagram } from '@/lib/diagramResolver';
import { ProvenanceBadge, ProvenanceCallout } from '@/components/ProvenanceBadge';
import TakeQuizModal from '@/components/TakeQuizModal';
import PaperPdfPanel from '@/components/PaperPdfPanel';
import ResourceDocumentNav from '@/components/ResourceDocumentNav';
import PaperViewSwitch from '@/components/PaperViewSwitch';
import PracticeHud from '@/components/PracticeHud';
import practice from '@/components/Practice.module.css';
import booklet from '@/components/PaperViewerBooklet.module.css';
import {safePaperOriginal, paperAnswer, paperChoices, paperQuestionNumber, paperScoringAnswers} from '@/lib/paperPresentation';
import { groupDuplicateQuestions } from '@/lib/uniqueQuestions';
import {questionSyllabus} from '@/lib/questionSyllabus';
import {scrollAndPulse} from '@/lib/anchorPulse';

interface Question {
  id: string;
  questionNumber: string;
  questionText: string;
  questionType: string;
  marks?: number;
  difficulty?: string;
  sourceRegion?: any;
  diagramBased?: boolean;
  topics?: Array<{ topic: { name: string; topicNumber?: string } }>;
  slos?: Array<{ slo: { code?: string; description: string } }>;
}

interface Paper {
  totalMarks?: number;
  durationMinutes?: number;
  rubricInstruction?: string;
  markScalingNote?: string;
  questionCount?: number;
  instructions?: string[];
  coverNote?: string;
  answerKeyLabel?: string;
  printedCode?: string;
  markingGuideUrl?: string;
  id: string;
  title: string;
  paperCode?: string;
  examYear?: number;
  examSession?: string | null;
  fileUrl?: string;
  subjectId?: string;
  boardCode?: string;
  academicClass?: { name: string; level: number };
  subject?: { id?: string; name: string };
}

interface Props {
  paper: Paper;
  questions: Question[];
  backUrl?: string;
  hideHeader?: boolean;
  resourceLinks?: React.ReactNode;
  pdfUrl?: string;
  historical?: boolean;
  readOnly?: boolean;
  initialView?: 'original';
  digitalContent?: React.ReactNode;
}

const syllabusBadge: React.CSSProperties = {
  background: '#ecfdf5', color: '#066e4f', border: '1px solid #a7f3d0',
  padding: '2px 9px', borderRadius: '5px', fontSize: '0.8rem', fontWeight: 800, textDecoration: 'none',
};

export default function PaperViewerClient({ paper, questions: sourceQuestions, backUrl, hideHeader = false, pdfUrl, historical = false, resourceLinks, readOnly = false, initialView, digitalContent }: Props) {
  const groups = groupDuplicateQuestions(sourceQuestions, question => ({ ...question, paperCode: paper.paperCode }));
  const questions = groups.map(([question]) => question);
  const hasDigital = questions.length > 0 || Boolean(digitalContent);
  const isPractical = /-P3$/i.test(paper.paperCode || '');
  const questionCount = paper.questionCount ?? questions.length;
  const [displayMode, setDisplayMode] = useState<'generated' | 'original_pdf'>(
    hasDigital && initialView !== 'original' ? 'generated' : 'original_pdf'
  );
  const [showCorrectAnswers, setShowCorrectAnswers] = useState<boolean>(false);
  const [interactiveMode, setInteractiveMode] = useState<boolean>(false);
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [quizModalOpen, setQuizModalOpen] = useState<boolean>(false);

  const original = safePaperOriginal(paper.paperCode, paper.fileUrl || pdfUrl);

  // Auto-open quiz modal if URL query indicates ?quiz=1, ?take=true, or #quiz
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const search = window.location.search || '';
      const hash = window.location.hash || '';
      const view = new URLSearchParams(search).get('view');
      if (view === 'original' && original) setDisplayMode('original_pdf');
      if (!readOnly && view === 'solved') {
        setShowCorrectAnswers(true);
        setRevealedSolutions(Object.fromEntries(questions.map(q=>[q.questionNumber,true])));
      }
      if (!readOnly && !isPractical && (search.includes('quiz') || search.includes('take') || hash === '#quiz')) {
        setQuizModalOpen(true);
      }
    }
  }, []);

  // Deep link from a source link: land on the question and pulse it.
  useEffect(() => {
    const followQuestion = () => {
      const match = window.location.hash.match(/^#question-(.+)$/);
      if (!match) return;
      scrollAndPulse('question-' + decodeURIComponent(match[1]), 'start');
    };
    followQuestion();
    window.addEventListener('hashchange', followQuestion);
    return () => window.removeEventListener('hashchange', followQuestion);
  }, []);

  // Interactive Simulator State (for Paper 1 MCQs)
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [checkedAnswers, setCheckedAnswers] = useState<Record<string, boolean>>({});

  const toggleSolution = (qNum: string) => {
    setRevealedSolutions(prev => ({ ...prev, [qNum]: !prev[qNum] }));
  };

  // Quick study and practice are two ways of revealing the key, so only one can be on.
  const toggleCorrectAnswers = () => {
    const next = !showCorrectAnswers;
    setShowCorrectAnswers(next);
    if (next) setInteractiveMode(false);
  };

  const togglePractice = () => {
    const next = !interactiveMode;
    setInteractiveMode(next);
    if (next) setShowCorrectAnswers(false);
  };

  const handleSelectOption = (qNum: string, option: string) => {
    if (checkedAnswers[qNum]) return; // locked after answering
    setUserAnswers(prev => ({ ...prev, [qNum]: option }));
    setCheckedAnswers(prev => ({ ...prev, [qNum]: true }));
  };

  // Parse metadata safely
  const parseSourceRegion = (sourceRegion: any) => {
    if (!sourceRegion) return {};
    if (typeof sourceRegion === 'string') {
      try {
        return JSON.parse(sourceRegion);
      } catch (e) {
        return {};
      }
    }
    return sourceRegion;
  };

  const isPaper2 = !isPractical && !paper.paperCode?.toUpperCase().includes('CHAP') && (
    (paper.paperCode && (paper.paperCode.toUpperCase().includes('-P2') || paper.paperCode.toUpperCase().endsWith('P2'))) ||
    (paper.title && paper.title.toUpperCase().includes('PAPER II')) ||
    questions.some(q => q.questionType === 'CONSTRUCTED_RESPONSE' || q.questionType === 'EXTENDED_RESPONSE')
  );

  const className = paper.academicClass?.name || 'Class IX';
  const isGrade9 = className.includes('IX') || paper.academicClass?.level === 9;
  const hsscAnnual = /^PHY-XI-(?:201[7-9]|202[1-5])-P[12]$/.test(paper.paperCode || '');
  const hsscPhysics = hsscAnnual || /^PHY-XII?-P[12]$/.test(paper.paperCode || '');
  const seniorBiology2026 = /^BIO-XII?-2026-P[12]$/.test(paper.paperCode || '');
  const hsscComputerScience = /^CS-XII?(?:-20\d{2})?-P[12]$/.test(paper.paperCode || '');
  const hsscBiologyAnnual = /^BIO-XI-(?:201[7-9]|202[1-5])-P[12]$/.test(paper.paperCode || '');
  const isHssc = hsscPhysics || hsscComputerScience || (paper.academicClass?.level ?? 0) >= 11;
  const classRoman = isHssc ? (paper.academicClass?.level === 11 ? 'XI' : 'XII') : isGrade9 ? 'IX' : 'X';
  const gradeLabel = `CLASS ${classRoman}`;
  const paperName = `${paper.subject?.name || 'Physics'} ${isPractical ? 'Paper III Practical' : isPaper2 ? 'Paper II' : 'Paper I'}`;
  const subjectSlug = paper.paperCode?.startsWith('MTH-')
    ? 'mathematics'
    : paper.paperCode?.startsWith('CS-')
      ? 'computer-science'
      : paper.paperCode?.startsWith('CHM-')
        ? 'chemistry'
        : paper.paperCode?.startsWith('BIO-')
          ? 'biology'
          : (paper.subject?.name || 'physics').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'physics';
  const companionPaperCode = !isPractical && paper.paperCode
    ? (isPaper2 ? paper.paperCode.replace(/-P2$/i, '-P1') : paper.paperCode.replace(/-P1$/i, '-P2'))
    : null;
  const companionPaperHref = companionPaperCode && companionPaperCode !== paper.paperCode ? `/past-papers/${companionPaperCode}` : null;
  const resolvedEmarkingHref = paper.markingGuideUrl ?? (
    /^CS-XI-2019-P[12]$/.test(paper.paperCode || '') ? '/resources/computer-science-xi-2019-emarking'
    : /^CS-XI-2023-P[12]$/.test(paper.paperCode || '') ? '/resources/computer-science-xi-2023-emarking'
    : /^CS-XI-2024-P[12]$/.test(paper.paperCode || '') ? '/resources/computer-science-xi-2024-marking'
    : hsscAnnual ? `/resources/physics-xi-${paper.examYear}-emarking`
    : (paper.examYear === 2024 || paper.examYear === 2025)
      ? `/resources/${subjectSlug}-${classRoman.toLowerCase()}-${paper.examYear}-emarking`
      : null
  );
  const subjectHubHref = `/akueb/${classRoman}/${subjectSlug}`;
  const subjectId = paper.subjectId || (paper.subject as any)?.id || '3e6f82ae-95dc-4edb-b806-d75b194a21cd';

  const practiceItems = isPaper2 ? [] : questions.map((question, index) => {
    const metadata = parseSourceRegion(question.sourceRegion);
    const choices = paperChoices(metadata.choices || metadata.options || (question as any).options || (question as any).choices || {});
    return {
      qNum: question.questionNumber || String(index + 1),
      correctKeys: paperScoringAnswers(metadata, choices)
    };
  }).filter(item => item.correctKeys.length);
  const practiceTotal = practiceItems.length;
  const useScorableQuizItems = isHssc || (!isPaper2 && /^(?:MTH-|CS-(?:IX|X)-|BIO-X-2026-)/.test(paper.paperCode || ''));
  const practiceAnswered = practiceItems.filter(item => userAnswers[item.qNum]).length;
  const practiceCorrect = practiceItems.filter(item => item.correctKeys.includes(userAnswers[item.qNum])).length;

  return (
    <div data-paper-page data-practice-active={interactiveMode && displayMode === 'generated' && !isPaper2 ? 'true' : undefined} style={{ marginTop: '0.5rem', paddingBottom: interactiveMode && displayMode === 'generated' ? '6.5rem' : undefined }}>

      {/* Top Paper Header Bar (Rendered only if not hidden by parent page) */}
      {!hideHeader && (
        <div style={{
          background: '#ffffff',
          border: '1px solid #e1e8e5',
          borderRadius: '16px',
          padding: '1.5rem 2rem',
          marginBottom: '1.5rem',
          boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div>
            <div style={{ marginBottom: '0.55rem' }}>
              <ProvenanceBadge
                tier="official-paper"
                board={paper.boardCode || 'AKU-EB'}
                classLabel={gradeLabel}
                subject={paper.subject?.name || 'Physics'}
                yearSession={paper.examSession ? `${paper.examYear ?? ''} ${paper.examSession}`.trim() : paper.examYear}
                paper={isPaper2 ? 'Paper II' : isPractical ? 'Paper III' : 'Paper I'}
                officialHref={original || undefined}
                officialLinkLabel="Original Board PDF"
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
              {backUrl && (
                <Link
                  href={backUrl}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    color: '#0b5e4a',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    background: '#e8f5f1',
                    padding: '3px 8px',
                    borderRadius: '6px'
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>All Model Papers</span>
                </Link>
              )}
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0b5e4a', background: '#e6f0ed', padding: '4px 10px', borderRadius: '4px' }}>
                {paper.paperCode || (isPaper2 ? `PHY-${isGrade9 ? 'IX' : 'X'}-${paper.examYear}-P2` : `PHY-${isGrade9 ? 'IX' : 'X'}-${paper.examYear}-P1`)}
              </span>
              <span style={{ fontSize: '0.8rem', color: '#666', background: '#f3f4f6', padding: '4px 8px', borderRadius: '4px', fontWeight: 600 }}>
                {isPaper2
                  ? 'Theory questions • Refer to original PDF'
                  : paper.paperCode?.startsWith('MTH-')
                    ? `${paper.totalMarks ?? questions.length} Marks • ${paper.durationMinutes ?? 80} Minutes`
                    : `${paper.totalMarks ?? questions.length} Marks • ${paper.durationMinutes ?? 70} Minutes`}
              </span>
              <span style={{ fontSize: '0.8rem', color: isPaper2 ? '#7c2d12' : '#1e3a8a', background: isPaper2 ? '#ffedd5' : '#dbeafe', padding: '4px 8px', borderRadius: '4px', fontWeight: 700 }}>
                {isPaper2 ? 'Paper II (Theory • CRQs & ERQs)' : 'Paper I (Multiple Choice Questions)'}
              </span>
            </div>

            <h1 style={{ color: '#1a3b32', fontSize: '1.65rem', margin: '0 0 0.35rem 0', fontWeight: 800 }}>
              {paper.title}
            </h1>

            <div style={{ display: 'flex', gap: '1.25rem', color: '#666', fontSize: '0.86rem', flexWrap: 'wrap' }}>
              <span><strong>Board:</strong> Aga Khan University Examination Board</span>
              <span><strong>Subject:</strong> {paper.subject?.name || 'Physics'}</span>
              <span><strong>Grade:</strong> {gradeLabel}</span>
              <span><strong>Questions:</strong> {questions.length} Items</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {!isPaper2 && !isPractical && !readOnly && (
              <button
                type="button"
                onClick={() => setQuizModalOpen(true)}
                style={{
                  background: '#0b5e4a',
                  color: '#ffffff',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '8px',
                  fontSize: '0.88rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontWeight: 700,
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(11, 94, 74, 0.2)'
                }}
              >
                <Award size={16} />
                <span>Take A Quiz</span>
              </button>
            )}

            {original && (
              <a
                href={original}
                download
                style={{
                  background: !isPaper2 ? '#ffffff' : '#0b5e4a',
                  color: !isPaper2 ? '#0b5e4a' : '#ffffff',
                  border: !isPaper2 ? '1.5px solid #0b5e4a' : 'none',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '8px',
                  fontSize: '0.88rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  cursor: 'pointer',
                  boxShadow: !isPaper2 ? 'none' : '0 2px 8px rgba(11, 94, 74, 0.2)'
                }}
              >
                <Download size={16} />
                <span>Download Official PDF</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Primary Display Mode Selector (Exact Dark Navy + Emerald Green Pill Switcher) */}
      {resourceLinks !== undefined ? (
        <ResourceDocumentNav
          links={resourceLinks}
          digitalLabel={hasDigital ? 'Digital Paper' : undefined}
          showOriginal={displayMode === 'original_pdf'}
          pdfAvailable={Boolean(original)}
          onShowDigital={() => setDisplayMode('generated')}
          onShowOriginal={() => setDisplayMode('original_pdf')}
        />
      ) : <PaperViewSwitch
        digitalLabel={hasDigital ? 'Digital Paper' : undefined}
        showOriginal={displayMode === 'original_pdf'}
        pdfAvailable={Boolean(original)}
        onShowDigital={() => setDisplayMode('generated')}
        onShowOriginal={() => setDisplayMode('original_pdf')}
      />}

      {/* ========================================================================= */}
      {/* OPTION 2: EMBEDDED ORIGINAL BOARD PDF VIEWER                              */}
      {/* ========================================================================= */}
      {displayMode === 'original_pdf' && (original ? (
        <PaperPdfPanel url={original} title={paper.title} />
      ) : <p>Original document unavailable.</p>)}

      {/* ========================================================================= */}
      {/* OPTION 1: GENERATED DIGITAL INTERACTIVE VIEW (WITH TOGGLE & WORKING SLOS) */}
      {/* ========================================================================= */}
      {displayMode === 'generated' && (
        <>
          {/* Control Bar (For Paper I: Answer Toggle & Timed Quiz | For Paper II: Exact Ditto Question Paper Notice + Link to Solved E-Marking Notes) */}
          {readOnly || isPractical ? null : !isPaper2 ? (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
              background: '#ffffff',
              border: '1.5px solid #dce5e1',
              borderRadius: '12px',
              padding: '1rem 1.5rem',
              marginBottom: '2rem',
              boxShadow: '0 2px 10px rgba(11, 94, 74, 0.04)'
            }} data-paper-actions>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  aria-pressed={showCorrectAnswers}
                  onClick={toggleCorrectAnswers}
                  data-paper-action="answers"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '9px 20px',
                    borderRadius: '30px',
                    fontSize: '0.9rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: showCorrectAnswers ? '2px solid #0b5e4a' : '2px solid #cbd5e1',
                    background: showCorrectAnswers ? '#ecfdf5' : '#f8fafc',
                    color: showCorrectAnswers ? '#0b5e4a' : '#475569',
                    boxShadow: showCorrectAnswers ? '0 2px 10px rgba(11, 94, 74, 0.15)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <span data-paper-icon style={{ fontSize: '1.15rem' }}>{showCorrectAnswers ? '✅' : '⚪'}</span>
                  <span data-paper-label="full">{showCorrectAnswers ? 'Hide correct answers' : 'Show correct answer only'}</span>
                  <span data-paper-label="short">{showCorrectAnswers ? 'Hide answers' : 'Show answers'}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={interactiveMode}
                  onClick={togglePractice}
                  data-paper-action="practice"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '9px 20px',
                    borderRadius: '30px',
                    fontSize: '0.9rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: interactiveMode ? '2px solid #2563eb' : '2px solid #cbd5e1',
                    background: interactiveMode ? '#eff6ff' : '#f8fafc',
                    color: interactiveMode ? '#1d4ed8' : '#475569',
                    boxShadow: interactiveMode ? '0 2px 10px rgba(37, 99, 235, 0.15)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <span data-paper-label="full">{interactiveMode ? '📝 Practice Mode (Active)' : '✏️ Practice & Select Options'}</span>
                  <span data-paper-label="short">{interactiveMode ? 'Practice on' : 'Practice'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuizModalOpen(true)}
                  data-paper-action="quiz"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '9px 22px',
                    borderRadius: '30px',
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: 'none',
                    background: '#0b5e4a',
                    color: '#ffffff',
                    boxShadow: '0 4px 14px rgba(11, 94, 74, 0.25)',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Award size={18} />
                  <span>Take A Quiz</span>
                </button>
              </div>
            </div>
          ) : (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
              background: '#f8fafc',
              border: '1.5px solid #cbd5e1',
              borderRadius: '12px',
              padding: '0.85rem 1.25rem',
              marginBottom: '1.5rem',
            }}>
              <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#334155' }}>
                📄 {paper.paperCode?.startsWith('CS-') || /^CHM-XII?-/.test(paper.paperCode || '') || /^MTH-XII?-MODEL-/.test(paper.paperCode || '') ? 'Digital study version of Paper II. The original PDF includes the full exam booklet.' : 'Exact Digital Copy of Official Paper II Question Booklet (Unanswered Exam Format • 2025 Syllabus Mapped)'}
              </span>
              {(paper.markingGuideUrl || hsscAnnual || /^MTH-(?:IX|X)-(?:201[789]|202[345])-P2$/.test(paper.paperCode || '') || (!seniorBiology2026 && !paper.paperCode?.includes('-P2')) || paper.paperCode?.includes('2024') || paper.paperCode?.includes('2025')) && !(paper.paperCode?.startsWith('CHM-') && (paper.examYear === 2021 || paper.examYear === 2022)) ? (
                <Link
                  href={paper.markingGuideUrl ?? (/^CS-XI-2019-P[12]$/.test(paper.paperCode || '') ? '/resources/computer-science-xi-2019-emarking' : /^CS-XI-2023-P[12]$/.test(paper.paperCode || '') ? '/resources/computer-science-xi-2023-emarking' : /^CS-XI-2024-P[12]$/.test(paper.paperCode || '') ? '/resources/computer-science-xi-2024-marking' : hsscAnnual ? `/resources/physics-xi-${paper.examYear}-emarking` : `/resources/${paper.paperCode?.startsWith('MTH-') ? 'mathematics' : paper.paperCode?.startsWith('CS-') ? 'computer-science' : paper.paperCode?.startsWith('CHM-') ? 'chemistry' : paper.paperCode?.startsWith('BIO-') ? 'biology' : 'physics'}-${isGrade9 ? 'ix' : 'x'}-${paper.examYear}-emarking`)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '7px 16px',
                    borderRadius: '8px',
                    background: '#066e4f',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    textDecoration: 'none',
                  }}
                >
                  <Sparkles size={15} />
                  <span>{/^CS-XI-2024-P[12]$/.test(paper.paperCode || '') ? 'Open project-authored marking guide →' : 'Open Solved E-Marking Notes (Better Responses) →'}</span>
                </Link>
              ) : null}
            </div>
          )}

          {/* Exam-Booklet 2-Column Layout: 68ch Serif Booklet + Sticky Question Jump Rail */}
          <div className={booklet.bookletShell}>
            <div className={booklet.bookletColumn}>
              <div className={booklet.bookletSheet}>
                {/* Compact Unified Provenance Masthead (keeps Q.1 above the fold) */}
                <div data-paper-cover className={booklet.compactMasthead}>
                  <div className={booklet.mastheadTopRow}>
                    <ProvenanceBadge
                      tier="official-paper"
                      board={paper.boardCode || 'AKU-EB'}
                      classLabel={gradeLabel}
                      subject={paper.subject?.name || 'Physics'}
                      yearSession={paper.examSession ? `${paper.examYear ?? ''} ${paper.examSession}`.trim() : paper.examYear}
                      paper={isPaper2 ? 'Paper II' : isPractical ? 'Paper III' : 'Paper I'}
                      officialHref={original || undefined}
                      officialLinkLabel="Original Board PDF"
                    />
                  </div>
                  <div className={booklet.mastheadTopRow}>
                    <div className={booklet.mastheadTitle}>
                      {paperName} — {paper.examSession?.toUpperCase().includes('MODEL') ? (isHssc && paper.examYear ? `Model Examinations ${paper.examYear}` : 'Model Examinations') : `Annual Examinations ${paper.examYear ?? ''}`}
                    </div>
                    <div className={booklet.mastheadSpecs}>
                      <span>Time: {paper.durationMinutes ?? (isPaper2 ? 110 : 70)} min</span>
                      <span>Marks: {paper.totalMarks ?? (isPaper2 ? 25 : questions.length)}</span>
                      {questionCount > 0 && <span>{questionCount} Items</span>}
                    </div>
                  </div>
                  {paper.coverNote && <p style={{ margin: 0, fontSize: '0.86rem', color: '#475569' }}>{paper.coverNote}</p>}

                  {/* Collapsible Original Print Instructions (keeps Q.1 immediately visible) */}
                  {!showCorrectAnswers && (!isPractical || paper.instructions) && (
                    <details data-paper-cover-notes className={booklet.instructionsDisclosure}>
                      <summary className={booklet.instructionsSummary}>
                        Original AKU-EB Cover Instructions &amp; Rubric
                      </summary>
                      <div className={booklet.instructionsBody}>
                        <div style={{ fontWeight: 700, marginBottom: '0.4rem' }}>
                          AGA KHAN UNIVERSITY EXAMINATION BOARD · {isHssc ? 'HSSC' : 'SSC'} · {gradeLabel}
                        </div>
                        {paper.instructions ? (
                          <ol style={{ margin: 0, paddingLeft: '1.25rem' }}>
                            {paper.instructions.map(instruction => <li key={instruction}><StructuredContent text={instruction} /></li>)}
                          </ol>
                        ) : isPaper2 ? (
                          <div>
                            <p style={{ margin: '0 0 0.5rem 0' }}>
                              1. Check your name and school information. Sign if it is accurate.
                            </p>
                            <p style={{ margin: '0 0 0.5rem 0' }}>
                              <strong>RUBRIC:</strong> {paper.rubricInstruction || 'Answer the questions according to the choices specified in the original paper and below each question.'}
                            </p>
                            <p style={{ margin: '0 0 0.5rem 0' }}>
                              3. Use a black pointer for answers and a black pencil for diagrams. Complete answers inside the allocated space.
                            </p>
                            <p style={{ margin: '0 0 0.35rem 0' }}>
                              4. The marks for the questions are shown in brackets [ ].
                            </p>
                            <p style={{ margin: 0 }}>
                              5. You may use a simple calculator if you wish.
                            </p>
                          </div>
                        ) : (
                          <ol style={{ margin: 0, paddingLeft: '1.25rem' }}>
                            <li>Read each question carefully.</li>
                            <li>Answer the questions on the separate answer sheet provided. DO NOT write your answers on the question paper.</li>
                            {paper.markScalingNote && <li>{paper.markScalingNote}</li>}
                            <li>There are 100 answer numbers on the answer sheet. Use answer numbers 1 to {questions.length} only.</li>
                            <li>In each question there are four choices A, B, C, D. Choose ONE. On the answer grid black out the circle for your choice with a pencil.</li>
                            <li>If you want to change your answer, ERASE the first answer completely with a rubber, before blacking out a new circle.</li>
                            <li>DO NOT write anything in the answer grid. The computer only records what is in the circles.</li>
                            <li>You may use a simple calculator if you wish.</li>
                          </ol>
                        )}
                      </div>
                    </details>
                  )}
                </div>

                {/* Questions Listing */}
                <div data-paper-questions className={booklet.questionStream}>
              {digitalContent}
              {questions.map((q, idx) => {
                const meta = parseSourceRegion(q.sourceRegion);
                const rawChoices = meta.choices || meta.options || (q as any).options || (q as any).choices || {};
                const choices: Record<string, string> = {};
                if (Array.isArray(rawChoices)) {
                  rawChoices.forEach((opt: any, i: number) => {
                    const k = (opt.id || opt.key || opt.label || ['A', 'B', 'C', 'D'][i] || '').toUpperCase();
                    const t = typeof opt === 'string' ? opt : (opt.text || opt.value || opt.content || '');
                    if (k) choices[k] = t;
                  });
                } else if (typeof rawChoices === 'object' && rawChoices !== null) {
                  Object.entries(rawChoices).forEach(([k, v]) => {
                    choices[k.toUpperCase()] = typeof v === 'string' ? v : (v as any)?.text || String(v);
                  });
                }
                const qNum = q.questionNumber || (idx + 1).toString();
                const isSolutionRevealed = revealedSolutions[qNum];
                const marks = q.marks || (meta.rubric ? meta.rubric.reduce((acc: number, r: any) => acc + (r.marks || 1), 0) : 3);
                const ruledLinesCount = marks <= 1 ? 3 : marks <= 2 ? 5 : marks <= 3 ? 7 : 12;

                // Historical papers can map to a different current class; link to that reviewed syllabus.
                const mappingLevel = historical && meta.current_syllabus_reviewed && [9, 10, 11, 12].includes(meta.mapping_scope?.grade)
                  ? meta.mapping_scope.grade : paper.academicClass?.level || 9;
                const mapping = questionSyllabus(meta,q.slos,mappingLevel,paper.subject?.name || 'Physics',paper.boardCode || 'AKU-EB',historical);
                const verifiedChapter = !meta.out_of_syllabus && mapping.status !== 'mapped' && meta.chapter_mapping_verified === true && meta.chapter_name && meta.chapter_href;
                const sscComputerScience = /^CS-(IX|X)-/.test(paper.paperCode || '');
                const sloCode = mapping.code;
                const topicName = mapping.topic;

                // Correct answer and candidate responses
                const correctKey = paperAnswer(meta, choices) || '';
                const scoringAnswers = paperScoringAnswers(meta, choices);
                const correctOptionText = choices[correctKey] || '';
                const sourceAcceptedOptions: string[] = meta.accepted_options || [];
                const hasBoardAlternates = typeof meta.official_answer === 'string' && meta.official_answer.includes(',');
                const independentlyWorked = meta.answer_origin === 'INDEPENDENTLY_WORKED';
                const optionLabel = hasBoardAlternates ? 'Board accepted' : independentlyWorked ? 'Independently accepted option' : 'Valid option';
                const answerSummary = scoringAnswers.length === 4 && Object.keys(choices).length === 4
                  ? 'Any option earns practice credit'
                  : sourceAcceptedOptions.length > 0
                  ? `${optionLabel}${!hasBoardAlternates && sourceAcceptedOptions.length > 1 ? 's' : ''}: ${sourceAcceptedOptions.join(', ')}`
                  : correctKey ? `${independentlyWorked ? 'Independently worked answer' : meta.answer_origin === 'PROJECT_SOLVED' ? 'Worked answer' : 'Correct Option'}: ${correctKey}`
                    : meta.single_answer_review_required ? 'Excluded from single-answer scoring'
                      : meta.answer_status === 'KEY_CONFLICT' ? 'No unique valid answer' : 'Review pending';
                const answerLabel = independentlyWorked ? 'Independently worked answer'
                  : meta.answer_origin === 'PROJECT_SOLVED' ? 'Project-solved answer' : 'Answer key';
                const betterResponse = meta.better_response || meta.model_answer || (
                  isPaper2
                    ? meta.explanation || 'A reviewed model response is not available for this item.'
                    : meta.explanation || (correctKey ? `${answerLabel}: ${correctKey} (${correctOptionText}).` : 'A reviewed answer key is not available.')
                );
                const optionFeedback: Array<{ key: string; reason: string }> = Array.isArray(meta.option_feedback) ? meta.option_feedback : [];
                const reviewedOptions = optionFeedback.filter(option => option.reason);
                const optionReview = reviewedOptions.length > 0 && (
                  <details>
                    <summary>Reasoning for each option</summary>
                    <ul>
                      {reviewedOptions.map(option => (
                        <li key={option.key}>
                          <strong>{option.key}{scoringAnswers.includes(option.key) ? ' (accepted)' : ''}.</strong> <MathText text={option.reason} />
                        </li>
                      ))}
                    </ul>
                  </details>
                );

                // Interactive practice variables
                const selectedOpt = userAnswers[qNum];
                const isChecked = checkedAnswers[qNum];
                const isCorrect = isChecked && scoringAnswers.includes(selectedOpt);
                const questionNumbers = [qNum, ...groups[idx].slice(1).map(question => question.questionNumber)];
                if (meta.group_question_number) questionNumbers.push(String(meta.group_question_number));
                const alternateAnchors = new Set(questionNumbers.flatMap(number => [String(number), paperQuestionNumber(number)]));
                alternateAnchors.delete(qNum);

                return (
                  <div id={"question-"+qNum} key={q.id} style={{
                    marginBottom: showCorrectAnswers ? '2.25rem' : '3rem',
                    paddingBottom: showCorrectAnswers ? '1.75rem' : '2.5rem',
                    borderBottom: idx === questions.length - 1 ? 'none' : '1px solid #e5e7eb'
                  }}>
                    {[...alternateAnchors].map(number => <span key={number} id={`question-${number}`} />)}
                    {readOnly && meta.choice_instruction && <p data-question-block style={{ fontWeight: 700 }}>{meta.choice_instruction}</p>}
                    {meta.assessmentSection && (() => {
                      const alternate = /^(?:BIO-(?:IX|X)-2022|PHY-I?X-202[12])-P1$/.test(paper.paperCode || '');
                      const split = alternate ? '41' : '51';
                      if (qNum !== '1' && qNum !== split) return null;
                      const range = alternate ? (qNum === '1' ? '1–40' : '41–50') : (qNum === '1' ? '1–50' : '51–65');
                      return <h2 style={{ margin: '0 0 1rem' }}>{meta.assessmentSection} (Questions {range})</h2>;
                    })()}

                    {/* Question Header & Marks */}
                    <div data-question-head className={booklet.questionHeadRow}>
                      <div className={booklet.questionStemGroup}>
                        {(() => {
                          const cleanQ = qNum.replace(/^Q\.?\s*/i, '').replace(/\.$/, '');
                          const displayQ = /^[0-9]+$/.test(cleanQ) ? `Q.${cleanQ}.` : `Q.${cleanQ}`;
                          return (
                            <span data-question-number className={booklet.questionNumber}>
                              {displayQ}
                            </span>
                          );
                        })()}
                        <div data-question-stem className={booklet.questionStem}>
                          <StructuredContent text={q.questionText} />
                        </div>
                      </div>
                      <span data-question-marks className={booklet.marksBadge}>
                        {isPaper2 ? `[${marks} ${marks === 1 ? 'Mark' : 'Marks'}]` : `[${q.marks ?? 1} ${(q.marks ?? 1) === 1 ? 'Mark' : 'Marks'}]`}
                      </span>
                    </div>

                    {/* Current 2025 Syllabus SLO Badge (or Out of 2025 Syllabus Badge) */}
                    {(!readOnly || verifiedChapter || mapping.status === 'mapped' || mapping.status === 'outside') && <div data-question-block data-slo-badge style={{
                      marginLeft: '2.5rem',
                      marginBottom: '1rem',
                      padding: '0.6rem 0.9rem',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem',
                      fontFamily: 'system-ui, -apple-system, sans-serif'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                        {verifiedChapter ? (
                          <Link href={verifiedChapter} style={syllabusBadge}>
                            2025 Syllabus: {meta.chapter_name} ↗
                          </Link>
                        ) : meta.mapping_status === 'MOVED_TO_GRADE_X' && mapping.href ? (
                          <Link href={mapping.href}>
                            Current syllabus: moved to Class X · SLO {sloCode}
                          </Link>
                        ) : mapping.status === 'mapped' && !meta.out_of_syllabus ? (
                          <Link
                            href={mapping.href!}
                            style={syllabusBadge}
                          >
                            2025 Syllabus: {mappingLevel !== paper.academicClass?.level ? `Class ${({ 9: 'IX', 10: 'X', 11: 'XI', 12: 'XII' } as Record<number, string>)[mappingLevel]} · ` : ''}SLO {sloCode}{topicName ? ` • ${topicName}` : ''} ↗
                          </Link>
                        ) : (
                          <span style={{
                            background: '#fef2f2',
                            color: '#b91c1c',
                            border: '1px solid #fecaca',
                            padding: '2px 9px',
                            borderRadius: '5px',
                            fontSize: '0.8rem',
                            fontWeight: 800
                          }}>
                            {meta.mapping_status === 'NO_DIRECT_OUTCOME' ? 'No direct match in the current syllabus' : mapping.status === 'outside' ? 'Out of syllabus' : 'SLO mapping awaiting review'}
                          </span>
                        )}
                        {(hsscPhysics || sscComputerScience || hsscBiologyAnnual) && mapping.status === 'mapped' && Array.isArray(meta.current_mapping) &&
                          meta.current_mapping.slice(1).map((outcome: { code: string; grade?: number }) => (
                            <Link key={outcome.code} href={(outcome.grade && !hsscBiologyAnnual ? (sscComputerScience ? `/akueb/${outcome.grade === 9 ? 'IX' : 'X'}/computer-science/syllabus` : `/akueb/${outcome.grade === 12 ? 'XII' : 'XI'}/physics/syllabus`) : mapping.href!.split('#')[0]) + '#slo-' + encodeURIComponent(outcome.code)}>
                              SLO {outcome.code} ↗
                            </Link>
                          ))}
                        {sscComputerScience && meta.mapping_reason && <span title={meta.mapping_reason}>Legacy-language practice</span>}

                        {(q.difficulty || meta.cognitive_level) && (
                          <span style={{
                            background: '#ffffff',
                            color: '#475569',
                            border: '1px solid #cbd5e1',
                            padding: '2px 8px',
                            borderRadius: '5px',
                            fontSize: '0.76rem',
                            fontWeight: 600
                          }}>
                            Cognitive Level: {(q.difficulty || meta.cognitive_level) === 'K' ? 'K (Knowledge)' : (q.difficulty || meta.cognitive_level) === 'U' ? 'U (Understanding)' : (q.difficulty || meta.cognitive_level) === 'A' ? 'A (Application)' : (q.difficulty || meta.cognitive_level)}
                          </span>
                        )}
                      </div>
                    </div>}
                    {!readOnly && meta.choice_instruction && <p data-question-block style={{ marginLeft: '2.5rem', fontWeight: 700 }}>{meta.choice_instruction}</p>}
                    {/* Cropped Diagram / Graph / Circuit (if present) */}
                    {(() => {
                      if (q.diagramBased === false || (q as any).isDiagram === false) return null;
                      const diagramSrc = hsscPhysics && isPaper2
                        ? meta.diagramUrl
                        : resolveQuestionDiagram(paper.paperCode || paper.title, qNum, q);
                      if (!diagramSrc) return null;
                      const secondDiagram = hsscPhysics && isPaper2 ? meta.secondDiagramUrl : undefined;
                      return (secondDiagram ? [diagramSrc, secondDiagram] : [diagramSrc]).map((src, index) => (
                        <div key={src} data-question-block style={{ textAlign: 'center', margin: '1.25rem 0', marginLeft: '2.5rem' }}>
                          <QuestionDiagram
                            src={src}
                            alt={`Diagram for Question ${qNum}${secondDiagram ? (index === 0 ? 'a' : 'b') : ''}`}
                          />
                        </div>
                      ));
                    })()}

                    {/* ---------------------------------------------------- */}
                    {/* PAPER 1: OPTIONS & VERIFIED KEY                      */}
                    {/* ---------------------------------------------------- */}
                    {!isPaper2 && (!meta.quiz_stem || (interactiveMode && correctKey)) && Object.keys(choices).length > 0 && (
                      <div data-question-block style={{ marginLeft: '2.5rem', marginBottom: '1rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>

                        {/* Interactive Practice Mode */}
                        {interactiveMode && correctKey ? (
                          <div className={practice.options}>
                            {['A', 'B', 'C', 'D'].map(optKey => {
                              const optText = choices[optKey] || '';
                              if (!optText) return null;
                              const isSelected = selectedOpt === optKey;
                              const isRight = isChecked && scoringAnswers.includes(optKey);
                              const isWrong = isChecked && isSelected && !isRight;
                              return <QuestionOptionContent key={optKey} text={optText} letter={optKey}>{label => (
                                <button
                                  type="button"
                                  disabled={isChecked}
                                  aria-disabled={isChecked}
                                  onClick={() => handleSelectOption(qNum, optKey)}
                                  className={[
                                    practice.option,
                                    isChecked ? practice.answered : '',
                                    !isChecked && isSelected ? practice.selected : '',
                                    isRight ? practice.correct : '',
                                    isWrong ? practice.wrong : ''
                                  ].filter(Boolean).join(' ')}
                                >
                                  <strong className={practice.key}>{optKey}.</strong>
                                  <div className={practice.text}>{label}</div>
                                  {isRight && <CheckCircle2 size={16} color="#16a34a" className={practice.mark} aria-hidden="true" />}
                                  {isWrong && <XCircle size={16} color="#dc2626" className={practice.mark} aria-hidden="true" />}
                                </button>
                              )}</QuestionOptionContent>;
                            })}
                          </div>
                        ) : (
                          /* Standard / Quick Study Mode Options */
                          <div style={{ display: 'grid', gridTemplateColumns: Object.values(choices).some(value => /^\s*\|/m.test(String(value))) ? 'minmax(0, 1fr)' : 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '0.65rem' }}>
                            {['A', 'B', 'C', 'D'].map(optKey => {
                              const optText = choices[optKey] || '';
                              if (!optText) return null;
                              const isThisCorrect = sourceAcceptedOptions.length > 0 ? sourceAcceptedOptions.includes(optKey) : optKey === correctKey;

                              return (
                                <div key={optKey} style={{
                                  display: 'flex',
                                  alignItems: 'flex-start',
                                  gap: '0.5rem',
                                  padding: showCorrectAnswers && isThisCorrect ? '8px 12px' : '6px 0',
                                  borderRadius: '6px',
                                  background: showCorrectAnswers && isThisCorrect ? '#dcfce7' : 'transparent',
                                  border: showCorrectAnswers && isThisCorrect ? '1.5px solid #22c55e' : 'none',
                                  color: showCorrectAnswers && isThisCorrect ? '#14532d' : '#374151',
                                  fontSize: '0.98rem',
                                  lineHeight: 1.5
                                }}>
                                  <strong style={{ minWidth: '22px', color: showCorrectAnswers && isThisCorrect ? '#166534' : '#111827' }}>
                                    {optKey}.
                                  </strong>
                                  <div style={{ flexGrow: 1, minWidth: 0 }}>
                                    <StructuredContent text={optText} />
                                  </div>
                                  {showCorrectAnswers && isThisCorrect && (
                                    <span style={{
                                      background: '#16a34a',
                                      color: '#fff',
                                      fontSize: '0.74rem',
                                      fontWeight: 800,
                                      padding: '2px 8px',
                                      borderRadius: '4px',
                                      marginLeft: 'auto',
                                      whiteSpace: 'nowrap'
                                    }}>
                                      {sourceAcceptedOptions.length > 0 ? `✓ ${optionLabel}` : meta.answer_origin === 'PROJECT_SOLVED' ? '✓ Worked answer' : '✓ Correct Key'}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Feedback appears the moment an option is tapped — no check step */}
                        {interactiveMode && isChecked && (
                          <div
                            role="status"
                            className={`${practice.feedback} ${isCorrect ? practice.feedbackCorrect : practice.feedbackWrong}`}
                            style={{ marginTop: '0.85rem' }}
                          >
                            <div className={practice.feedbackTitle}>
                              {isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                              <span>{isCorrect ? 'Correct' : 'Incorrect'}</span>
                              {scoringAnswers.map(key => <div key={key}>{scoringAnswers.length > 1 ? 'Accepted option' : 'Correct option'} ({key}) <StructuredContent text={choices[key]} /></div>)}
                            </div>
                            {!isCorrect && selectedOpt && (
                              <div className={practice.reason}>
                                <strong>Why Option ({selectedOpt}) is incorrect: </strong>
                                <MathText text={optionFeedback.find(option => String(option.key).toUpperCase() === selectedOpt)?.reason || 'A reason for this choice is pending review.'} />
                              </div>
                            )}
                            <div className={practice.explanation}>
                              <strong>{scoringAnswers.length > 1 ? 'Why these options earn credit' : `Why option (${correctKey}) earns credit`}: </strong>
                              <MathText text={betterResponse} />
                            </div>
                            {optionReview}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ---------------------------------------------------- */}
                    {/* PAPER 1: SOLUTION / REASONING CARD                   */}
                    {/* ---------------------------------------------------- */}
                    {!readOnly && !isPaper2 && (
                      <div data-question-block style={{ marginLeft: '2.5rem', marginTop: '0.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
                        {showCorrectAnswers ? (
                          /* Quick Study: Automatically Show Solution & Key */
                          <ProvenanceCallout
                            tier={independentlyWorked || meta.answer_origin === 'PROJECT_SOLVED' ? 'rise-worked' : 'rise-explanation'}
                            summary={
                              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#166534', background: '#dcfce7', padding: '2px 8px', borderRadius: '4px' }}>
                                {answerSummary}
                              </span>
                            }
                          >
                            <MathText text={betterResponse} />
                            {meta.answer_review_note && <p><MathText text={meta.answer_review_note} /></p>}
                            {optionReview}
                          </ProvenanceCallout>
                        ) : (
                          /* Default: Toggleable Solution Button */
                          <div>
                            <button
                              type="button"
                              onClick={() => toggleSolution(qNum)}
                              style={{
                                background: isSolutionRevealed ? '#e6f0ed' : '#f3f4f6',
                                color: isSolutionRevealed ? '#0b5e4a' : '#4b5563',
                                border: '1px solid',
                                borderColor: isSolutionRevealed ? '#b7dfd2' : '#d1d5db',
                                padding: '6px 14px',
                                borderRadius: '6px',
                                fontSize: '0.84rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem'
                              }}
                            >
                              {isSolutionRevealed ? <EyeOff size={15} /> : <Eye size={15} />}
                              {isSolutionRevealed ? 'Hide Solution' : 'View Solution & Key'}
                            </button>

                            {isSolutionRevealed && (
                              <ProvenanceCallout
                                tier={independentlyWorked || meta.answer_origin === 'PROJECT_SOLVED' ? 'rise-worked' : 'rise-explanation'}
                                style={{ marginTop: '0.75rem' }}
                                summary={
                                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#166534', background: '#dcfce7', padding: '3px 8px', borderRadius: '4px' }}>
                                    {answerSummary}
                                  </span>
                                }
                              >
                                <MathText text={betterResponse} />
                                {meta.answer_review_note && <p role="note"><MathText text={meta.answer_review_note} /></p>}
                                {optionReview}
                              </ProvenanceCallout>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ---------------------------------------------------- */}
                    {/* PAPER 2: EXACT DITTO DIGITAL QUESTION BOOKLET LINES  */}
                    {/* (No answers shown in Paper II; solutions are in      */}
                    {/*  the E-Marking Notes Digital Paper)                  */}
                    {/* ---------------------------------------------------- */}
                    {isPaper2 && (
                      <div data-question-block style={{ marginLeft: '2.5rem', marginTop: '0.75rem' }}>
                        {(hsscAnnual || paper.markingGuideUrl) && meta.emarkingExamples?.map((item: { part: string; solution: string; pdf: string; better?: string; weaker?: string; overall?: string; betterNotes?: string; weakerNotes?: string }) => (
                          <details key={item.part} style={{ marginBottom: '1rem' }}>
                            <summary>{paper.markingGuideUrl ? 'Board marking notes and examples' : 'Worked solution and board examples'} · Q{item.part}</summary>
                            <StructuredContent text={item.solution} />
                            <p><a href={item.pdf} target="_blank" rel="noreferrer">Open the board’s original marking notes</a></p>
                            {item.overall && <StructuredContent text={item.overall} />}
                            {item.betterNotes && <StructuredContent text={item.betterNotes} />}
                            {item.better && <figure>
                              <figcaption>Stronger response · board example</figcaption>
                              <QuestionDiagram src={item.better} alt={`Stronger response for question ${item.part}`} />
                            </figure>}
                            {item.weakerNotes && <StructuredContent text={item.weakerNotes} />}
                            {item.weaker && <figure>
                              <figcaption>Weaker response · board example</figcaption>
                              <QuestionDiagram src={item.weaker} alt={`Weaker response for question ${item.part}`} />
                            </figure>}
                          </details>
                        ))}
                        {meta.model_answer_origin && (
                          <details style={{ marginBottom: '1rem' }}>
                            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{meta.official_marking_notes || meta.better_response_image || meta.weaker_response_image ? 'Worked solution and e-marking examples' : 'Worked solution'}</summary>
                            <p><strong>Supplementary worked solution</strong> · {meta.model_answer_origin}</p>
                            <StructuredContent text={meta.model_answer || ''} />
                            {meta.mapping_status === 'NO_DIRECT_OUTCOME' && meta.mapping_reason && <p role="note">{meta.mapping_reason}</p>}
                            {meta.official_marking_notes && <><h4>Official checking comments</h4><StructuredContent text={meta.official_marking_notes} /></>}
                            {meta.answer_review_note && <p role="note"><strong>Source discrepancy:</strong> {meta.answer_review_note}</p>}
                            {meta.original_reference_source && <p><a href={meta.original_reference_source} target="_blank" rel="noreferrer">Original board e-marking notes</a></p>}
                            {(['better', 'weaker'] as const).map(kind => meta[`${kind}_response_image`] && (
                              <figure key={kind}>
                                <figcaption>{kind === 'better' ? 'Better' : 'Weaker'} response · original board example</figcaption>
                                {meta[`${kind}_response`] && <StructuredContent text={meta[`${kind}_response`]} />}
                                <QuestionDiagram src={meta[`${kind}_response_image`]} alt={`${kind} response for question ${qNum}`} />
                              </figure>
                            ))}
                          </details>
                        )}
                        {!hsscPhysics && Array.from({ length: ruledLinesCount }).map((_, lIdx) => (
                          <div
                            key={lIdx}
                            style={{
                              height: '32px',
                              borderBottom: '1px solid #111827',
                              width: '100%',
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {interactiveMode && !isPaper2 && <div data-paper-summary role="status" style={{padding:'1rem 1.5rem',display:'flex',gap:'1rem',flexWrap:'wrap',alignItems:'center',borderTop:'1px solid var(--border-color)',color:'var(--text-color)'}}><strong>Answered {practiceAnswered} of {practiceTotal} · {practiceCorrect} correct</strong><button onClick={()=>{setUserAnswers({});setCheckedAnswers({});}} style={{padding:'.65rem 1rem',borderRadius:8,border:'1px solid var(--border-color)',background:'var(--card-bg)',color:'var(--text-color)'}}>Reset practice</button></div>}
                {/* Examination Booklet Footer */}
                <div data-paper-footer style={{
                  borderTop: '1.5px solid #1f2937',
                  padding: '1rem 1.5rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  fontSize: '0.84rem',
                  fontFamily: "var(--font-booklet-serif, 'Source Serif 4', Georgia, serif)",
                  fontWeight: 700,
                  color: '#111827',
                  background: '#fbfaf7'
                }}>
                  <span>{paper.printedCode ?? (readOnly || isHssc || paper.paperCode?.startsWith('CS-') || paper.paperCode?.startsWith('CHM-') || paper.paperCode?.startsWith('MTH-') ? paper.paperCode : !isGrade9 ? (isPaper2 ? 'S2502-1721120' : 'S2502-1721110') : paper.examYear === 2024 ? (isPaper2 ? 'S2401-1711120' : 'S2401-1711110') : (isPaper2 ? 'S2501-1711120' : 'S2501-1711110'))}</span>
                  <span style={{ letterSpacing: '1px' }}>END OF PAPER</span>
                  <span>{paperName}</span>
                </div>
              </div>

              {/* NextStepStrip: Guide students to the next relevant resource */}
              <section className={booklet.nextStepStrip} aria-label="Continue studying">
                <h2 className={booklet.nextStepHeading}>Continue Studying</h2>
                <div className={booklet.nextStepLinks}>
                  {companionPaperHref && (
                    <Link href={companionPaperHref} className={booklet.nextStepLink}>
                      <span>{isPaper2 ? 'Practice Paper I (MCQs)' : 'Continue to Paper II (CRQs & ERQs)'}</span>
                      <ChevronRight size={15} />
                    </Link>
                  )}
                  {resolvedEmarkingHref && (
                    <Link href={resolvedEmarkingHref} className={booklet.nextStepLink}>
                      <span>Open E-Marking Notes &amp; Scripts</span>
                      <ChevronRight size={15} />
                    </Link>
                  )}
                  <Link href={subjectHubHref} className={booklet.nextStepLink}>
                    <span>{paper.subject?.name || 'Subject'} {classRoman} Hub</span>
                    <ChevronRight size={15} />
                  </Link>
                </div>
              </section>
            </div>

            {/* Sticky Question Jump Rail & Provenance Metadata */}
            <aside className={booklet.jumpRail} aria-label="Question jump navigation">
              {questions.length > 0 && (
                <div>
                  <h2 className={booklet.railHeading}>Questions (1–{questions.length})</h2>
                  <div className={booklet.jumpGrid} style={{ marginTop: '0.5rem' }}>
                    {questions.map((q, idx) => {
                      const qNum = q.questionNumber || String(idx + 1);
                      const cleanLabel = qNum.replace(/^Q\.?\s*/i, '').replace(/\.$/, '');
                      const meta = parseSourceRegion(q.sourceRegion);
                      const choices = paperChoices(meta.choices || meta.options || (q as any).options || (q as any).choices || {});
                      const scoring = paperScoringAnswers(meta, choices);
                      const selected = userAnswers[qNum];
                      const checked = checkedAnswers[qNum];
                      const stateClass = checked
                        ? (scoring.includes(selected) ? booklet.jumpBtnCorrect : booklet.jumpBtnWrong)
                        : selected
                          ? booklet.jumpBtnAnswered
                          : '';
                      return (
                        <a
                          key={q.id}
                          href={`#question-${qNum}`}
                          className={`${booklet.jumpBtn}${stateClass ? ` ${stateClass}` : ''}`}
                          aria-label={`Jump to question ${cleanLabel}`}
                        >
                          {cleanLabel}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className={booklet.railMetaList}>
                <div><strong>Code:</strong> {paper.paperCode || 'N/A'}</div>
                <div><strong>Board:</strong> {paper.boardCode || 'AKU-EB'}</div>
                <div><strong>Class:</strong> {gradeLabel}</div>
                <div><strong>Time:</strong> {paper.durationMinutes ?? (isPaper2 ? 110 : 70)} min</div>
                <div><strong>Marks:</strong> {paper.totalMarks ?? (isPaper2 ? 25 : questions.length)}</div>
              </div>

              <p className={booklet.railDisclaimer}>
                Official AKU-EB paper archive. Worked explanations and SLO links are authored independently by Rise Learner.
              </p>
            </aside>
          </div>

          {interactiveMode && !isPaper2 && (
            <PracticeHud total={practiceTotal} answered={practiceAnswered} correct={practiceCorrect} />
          )}
        </>
      )}

      {/* Full-featured Take A Quiz Modal */}
      {!readOnly && !isPractical && <TakeQuizModal
        isOpen={quizModalOpen}
        onClose={() => setQuizModalOpen(false)}
        paperTitle={paper.title}
        paperCode={paper.paperCode || 'PHY-IX-P1'}
        questions={questions.filter((question, index) =>
          !useScorableQuizItems || practiceItems.some(item => item.qNum === (question.questionNumber || String(index + 1)))
        ).map(question => {
          const stem = parseSourceRegion(question.sourceRegion).quiz_stem;
          return typeof stem === 'string' ? { ...question, questionText: stem } : question;
        })}
      />}

    </div>
  );
}
