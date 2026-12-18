'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Sparkles, CheckCircle2, XCircle, AlertTriangle, Clock,
  ArrowRight, ArrowLeft, ShieldCheck, RotateCcw,
  Eye, Check, X, Maximize, Minimize, Info, ShieldAlert,
  Bookmark, Trophy, BarChart3, Zap, WifiOff, RefreshCw
} from 'lucide-react';
import MathText from '@/components/MathText';
import McqOptionReasons from '@/components/McqOptionReasons';
import AuthModal from '@/components/AuthModal';
import { useDialog } from '@/lib/use-dialog';
import { remainingSecondsFromMono, useSecureExam } from '@/lib/use-secure-exam';
import { z } from 'zod';
import StructuredContent, { QuestionOptionContent } from '@/components/StructuredContent';
import styles from '@/components/rise/quiz.module.css';
const PAPER_SUBJECT_SLUGS: Record<string, string> = {
  PHY: 'physics',
  CHM: 'chemistry',
  BIO: 'biology',
  MTH: 'mathematics',
  CS: 'computer-science',
};

function resolveChapterPracticeHref(paperCode: string, topicName: string): string {
  const match = (paperCode || '').toUpperCase().match(/^(PHY|CHM|BIO|MTH|CS)-(IX|X|XI|XII)\b/);
  const query = topicName ? `?q=${encodeURIComponent(topicName)}` : '';
  if (match) {
    const slug = PAPER_SUBJECT_SLUGS[match[1]];
    if (slug) return `/akueb/${match[2]}/${slug}/mcqs${query}`;
  }
  return `/mcqs${query}`;
}

import { resolveQuestionDiagram } from '@/lib/diagramResolver';
import QuestionDiagram from '@/components/QuestionDiagram';
import { quizQuestionDiagram } from '@/lib/guest-attempts';
import { paperCropUrl } from '@/lib/paperCropUrl';
import { decryptQuestionReveal } from '@/lib/quiz-crypto';
import { paperScoringAnswers, paperChoices, paperMetadata } from '@/lib/paperPresentation';
import {
  readExam,
  readAttemptHistory,
  saveAttemptHistory,
  preloadAllPaperDiagramsOffline,
  getCachedDiagramSrc,
  cacheSingleDiagramOffline,
  revokeDiagramBlobUrls,
  GUEST_RETENTION_MS,
  type AttemptHistoryEntry,
  type AttemptQuestionReview,
  type OfflineDiagramProgress,
} from '@/lib/exam-cache';
import {
  MIN_PERCENTILE_ATTEMPTS,
  getBaselineQuestionTelemetry,
  computeCompositeIndex,
  classifySpeedAccuracyQuadrant,
  type PaperAnalyticsPayload,
  type LeaderboardEntry,
} from '@/lib/quiz-analytics';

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

export interface ShuffledQuestion {
  id: string;
  displayNumber: number;
  originalQuestionNumber: string;
  questionText: string;
  questionType: string;
  marks: number;
  difficulty?: string;
  diagramUrl?: string;
  diagramBased?: boolean;
  isDiagram?: boolean;
  sourceRegion?: any;
  options: Record<string, string>;
  correctOption: string;
  explanation: string;
  optionFeedback?: Record<string, string>;
  encryptedReveal?: string;
  topicName: string;
  topicNumber?: string;
  sloCode?: string;
  selectedText?: string;
  serverScore?: number | null;
  serverMarks?: number;
  whyIncorrect?: string;
}

export interface TabSwitchRecord {
  index: number;
  leftAt: string;
  returnedAt: string;
  durationSeconds: number;
}

interface TakeQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  paperTitle: string;
  paperCode: string;
  questions: Question[];
  listeningAudioUrl?: string;
}

export default function TakeQuizModal({
  isOpen,
  onClose,
  paperTitle: initialPaperTitle,
  paperCode,
  questions,
  listeningAudioUrl,
}: TakeQuizModalProps) {
  const officialDuration = /^PHY-IX-201[78]-P1(?:-MCQS-\d+)?$/i.test(paperCode) ? 35 : /^(?:CS-XI|PHY-IX|CHM-XII)-2019-P1(?:-MCQS-\d+)?$/i.test(paperCode) ? 45 : /^(?:CS-XI-2021|BIO-XI-202[12]|CHM-XII?-202[12])-P1(?:-MCQS-\d+)?$/i.test(paperCode) ? 130 : /^(?:CS-XII?(?:-20\d{2})?|BIO-XII?-MODEL-20\d{2}|BIO-XI-202[345]|CHM-XII?-(?:MODEL-)?20\d{2}|MTH-XII?-MODEL-20\d{2})-P1(?:-MCQS-\d+)?$/i.test(paperCode) ? 90 : /^(?:BIO-(?:IX|X)-2022|PHY-IX-202[12])-P1(?:-MCQS-\d+)?$/i.test(paperCode) ? 100
    : /^(?:PHY-IX-202[36]|BIO-(?:IX-(?:MODEL-2026|2024)|X-(?:MODEL-2027|2023|2025)))-P1(?:-MCQS-\d+)?$/i.test(paperCode)
      ? 70 : /^MTH-(?:(?:IX|X)-2026|X)-P1$/i.test(paperCode) ? 80 : /^(?:(?:PHY|BIO)-XI-201[78]|CHM-XII?-201[78])-P1(?:-MCQS-\d+)?$/i.test(paperCode) ? 40 : /^PHY-XI-202[12]-P1$/i.test(paperCode) ? 130 : 50;
  // Navigation / Phase State: 'auth' -> 'setup' -> 'active' -> 'completed'
  const [phase, setPhase] = useState<'auth' | 'setup' | 'active' | 'completed'>('setup');
  const [showFinishConfirmModal, setShowFinishConfirmModal] = useState<boolean>(false);

  // Guard onClose during active quiz so pressing Escape or clicking outside pops up "Finish the quiz first"
  const guardedClose = useCallback(() => {
    if (phase === 'active') {
      setShowFinishConfirmModal(true);
      return;
    }
    onClose();
  }, [phase, onClose]);

  const dialogProps = useDialog(isOpen, 'Assessment', guardedClose);

  const [loadingQuizQuestions, setLoadingQuizQuestions] = useState<boolean>(false);
  const [startQuizError, setStartQuizError] = useState<string | null>(null);

  // Student Authentication State
  const [student, setStudent] = useState<{ id?: string; name: string; age?: number; classLevel?: string } | null>(null);

  // Setup / Timer Options & Resume vs Start Fresh State
  const [isTimed, setIsTimed] = useState<boolean>(true);
  const [selectedDurationMin, setSelectedDurationMin] = useState<number>(officialDuration);
  const [forceNewAttempt, setForceNewAttempt] = useState<boolean>(false);
  const [savedResumeInfo, setSavedResumeInfo] = useState<{
    attemptId: string;
    answeredCount: number;
    totalCount: number;
    lastQuestionNum: number;
    remainingMinutes: number;
  } | null>(null);
  const [showResumePromptModal, setShowResumePromptModal] = useState<boolean>(false);

  // Active Quiz State (Randomized Questions & Options)
  const [activeQuestions, setActiveQuestions] = useState<ShuffledQuestion[]>([]);
  const [fullPaperQuestions, setFullPaperQuestions] = useState<ShuffledQuestion[]>([]);
  const [isRetrySubsetMode, setIsRetrySubsetMode] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [userSelections, setUserSelections] = useState<Record<string, string>>({}); // { [displayNum]: optionKey }
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(50 * 60);
  const [showQuestionGrid, setShowQuestionGrid] = useState<boolean>(false);
  const paletteRef = useRef<HTMLDivElement | null>(null);
  const [quizStartTime, setQuizStartTime] = useState<number>(Date.now());

  // Per-Question Active Time Tracking & Bookmarks
  const [questionTimes, setQuestionTimes] = useState<Record<string, number>>({});
  const [bookmarkedQuestions, setBookmarkedQuestions] = useState<number[]>([]);

  // 2-Stage Full-Paper Offline Diagram Cache Progress & Failed Image Retry State
  const [diagramCacheProgress, setDiagramCacheProgress] = useState<OfflineDiagramProgress>({
    cachedCount: 0,
    totalDiagrams: 0,
    ready: false,
  });
  const [diagramLoadFailed, setDiagramLoadFailed] = useState<Record<string, boolean>>({});
  const [diagramRetryTick, setDiagramRetryTick] = useState<number>(0);

  // Attempt History (Single-Row Grouped Pills & Click-to-Inspect Drawer)
  const [attemptHistory, setAttemptHistory] = useState<AttemptHistoryEntry[]>([]);
  const [selectedHistoryAttempt, setSelectedHistoryAttempt] = useState<AttemptHistoryEntry | null>(null);

  // Community Telemetry, Percentile & Live Leaderboard State
  const [paperAnalytics, setPaperAnalytics] = useState<PaperAnalyticsPayload | null>(null);
  const [leaderboardTab, setLeaderboardTab] = useState<'first' | 'best'>('first');
  const [activeResultTab, setActiveResultTab] = useState<'review' | 'leaderboard' | 'chapters'>('review');

  // Anti-Cheat & Screenshot Prevention State
  const [tabSwitchLogs, setTabSwitchLogs] = useState<TabSwitchRecord[]>([]);
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const [lastSwitchDuration, setLastSwitchDuration] = useState<number>(0);
  const [cheatWarningVisible, setCheatWarningVisible] = useState<boolean>(false);
  const [showSwitchAuditModal, setShowSwitchAuditModal] = useState<boolean>(false);
  const [screenshotAlert, setScreenshotAlert] = useState<boolean>(false);
  const [isWindowMasked, setIsWindowMasked] = useState<boolean>(false);
  const [isFocusLost, setIsFocusLost] = useState<boolean>(false);
  const [screenshotAttemptCount, setScreenshotAttemptCount] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [canFullscreen, setCanFullscreen] = useState<boolean>(false);

  // Completion State
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [completionData, setCompletionData] = useState<any>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'attempted' | 'incorrect' | 'unattempted'>('all');
  const autoFinishedRef = useRef<boolean>(false);
  const retryDeadlineMonoRef = useRef<number | null>(null);

  const engine = useSecureExam({
    isOpen: isOpen && phase === 'active' && !isRetrySubsetMode,
    paperCode,
    practiceDurationMin: selectedDurationMin,
    practiceUntimed: !isTimed,
    forceNewAttempt,
    guestQuestions: questions,
    guestTitle: initialPaperTitle,
  });
  const [preview, setPreview] = useState<{ title: string; count: number; practice: boolean } | null>(null);
  const displayCode = paperCode.startsWith('SSC~') ? initialPaperTitle.split(' · ')[0] : paperCode;
  const paperTitle = engine.exam?.quizTitle || preview?.title || initialPaperTitle;
  // Chapter and past-paper launches use locally built quiz codes the server has no
  // record of, so the preview never resolves; their preloaded questions are still
  // fully practice-capable and must keep the mode and duration controls usable.
  const canConfigure = preview ? preview.practice : questions.length > 0;

  useEffect(() => {
    if (phase === 'setup') setLoadingQuizQuestions(false);
  }, [phase]);

  // Keep the open answer sheet centred on the question being answered, which
  // matters when the attempt order is randomised.
  useEffect(() => {
    if (!showQuestionGrid) return;
    const recenter = () => {
      const wrap = paletteRef.current;
      const current = wrap?.querySelector<HTMLElement>('[aria-current="true"]');
      if (!wrap || !current) return;
      const wrapRect = wrap.getBoundingClientRect();
      const slotRect = current.getBoundingClientRect();
      if (slotRect.top < wrapRect.top || slotRect.bottom > wrapRect.bottom) {
        wrap.scrollTop += slotRect.top - wrapRect.top - (wrap.clientHeight - slotRect.height) / 2;
      }
    };
    recenter();
    window.addEventListener('resize', recenter);
    return () => window.removeEventListener('resize', recenter);
  }, [showQuestionGrid, currentIndex]);

  // Load Attempt History, Saved In-Progress Attempt, and Community Analytics on Modal Open
  useEffect(() => {
    if (!isOpen || !paperCode) return;
    let active = true;

    // 1. Load past attempts for this quiz from IndexedDB
    void readAttemptHistory(paperCode).then(list => {
      if (active) setAttemptHistory(list);
    });

    // 2. Fetch community per-question timings & leaderboard
    void fetch('/api/quizzes/' + encodeURIComponent(paperCode) + '/analytics')
      .then(r => r.json())
      .then(data => {
        if (active && data?.analytics) setPaperAnalytics(data.analytics);
      })
      .catch(() => undefined);

    // 3. Check if an unfinished in-progress attempt exists in IndexedDB or server.
    //    Only meaningful on the setup screen; a scan during the active phase would
    //    leave a stale banner behind after the attempt is submitted.
    setSavedResumeInfo(null);
    if (phase === 'setup') {
      void (async () => {
        const owner = typeof window !== 'undefined' ? sessionStorage.getItem('exam-user') || '' : '';
        const localKeys = owner
          ? [`exam:${owner}:${paperCode}`, `exam:guest:${paperCode}`]
          : [`exam:guest:${paperCode}`];
        for (const key of localKeys) {
          const cached = await readExam(key).catch(() => undefined);
          if (cached && !cached.submitted && cached.questions?.length) {
            const answeredCount = Object.keys(cached.answers || {}).length;
            if (answeredCount > 0 && Date.parse(cached.deadline) > Date.now()) {
              const remMin = Math.max(1, Math.ceil((Date.parse(cached.deadline) - Date.now()) / 60000));
              if (active) {
                setSavedResumeInfo({
                  attemptId: cached.id,
                  answeredCount,
                  totalCount: cached.questions.length,
                  lastQuestionNum: (cached.currentIndex ?? answeredCount) + 1,
                  remainingMinutes: remMin,
                });
              }
              return;
            }
          }
        }
        // Also check server recovery endpoint
        try {
          const res = await fetch('/api/quizzes/' + encodeURIComponent(paperCode) + '/attempt');
          if (res.ok) {
            const rec = await res.json();
            if (rec?.hasActiveAttempt && rec.attempt?.questions?.length) {
              const ansCount = Object.keys(rec.attempt.answers || {}).length;
              if (ansCount > 0 && rec.attempt.remainingSeconds > 0 && active) {
                const next = rec.attempt.questions.findIndex((q: {id: string}) => !rec.attempt.answers[q.id]);
                setSavedResumeInfo({
                  attemptId: rec.attempt.id,
                  answeredCount: ansCount,
                  totalCount: rec.attempt.questions.length,
                  lastQuestionNum: Math.max(0, next) + 1,
                  remainingMinutes: Math.max(1, Math.ceil((rec.attempt.remainingSeconds || 1800) / 60)),
                });
              }
            }
          }
        } catch {
          // Ignore if offline or unauthenticated
        }
      })();
    }

    return () => {
      active = false;
    };
  }, [isOpen, paperCode, phase]);

  // Browser Back-Button Lock (`history.pushState` + `popstate`) during Active Quiz
  useEffect(() => {
    if (!isOpen || phase !== 'active' || typeof window === 'undefined') return;
    window.history.pushState({ akuQuizActiveGuard: true }, '');
    const onPopState = () => {
      // Re-push guard state so the user stays on the quiz and open Finish Confirmation Modal
      window.history.pushState({ akuQuizActiveGuard: true }, '');
      setShowFinishConfirmModal(true);
    };
    // Reload/close needs the browser's own confirmation; scripts cannot cancel it silently.
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
      return '';
    };
    const root = document.documentElement;
    const previousOverscroll = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = 'contain';
    window.addEventListener('popstate', onPopState);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('beforeunload', onBeforeUnload);
      root.style.overscrollBehaviorY = previousOverscroll;
    };
  }, [isOpen, phase]);

  // Track fullscreen support so phones without the API (iOS Safari) do not get a dead button.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    setCanFullscreen(typeof document.documentElement.requestFullscreen === 'function');
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // 2-Stage Full-Paper Offline Diagram Preloader (Caches Q1-Q3 immediately, then drains Q4-Q40 in background)
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const controller = new AbortController();
    const sourceList = activeQuestions.length > 0 ? activeQuestions : questions || [];
    const urls: string[] = [];
    for (const q of sourceList) {
      const url = quizQuestionDiagram(q);
      if (url) urls.push(paperCropUrl(url));
    }
    void preloadAllPaperDiagramsOffline(
      urls,
      progress => setDiagramCacheProgress(progress),
      controller.signal
    );
    return () => controller.abort();
  }, [isOpen, questions, activeQuestions.length]);

  // Auto-retry any failed diagram immediately when the browser comes back online
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      setDiagramLoadFailed({});
      setDiagramRetryTick(t => t + 1);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Per-Question Active Dwell Timer (ticks every 1s on unanswered current question while window is focused)
  useEffect(() => {
    if (phase !== 'active' || !activeQuestions[currentIndex] || showFinishConfirmModal || showSwitchAuditModal) return;
    const q = activeQuestions[currentIndex];
    const dKey = String(q.displayNumber);
    const alreadyAnswered = Boolean(userSelections[dKey]);
    if (alreadyAnswered) return;

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setQuestionTimes(prev => {
        const nextVal = (prev[dKey] || 0) + 1;
        const next = { ...prev, [dKey]: nextVal };
        if (nextVal % 3 === 0) {
          engine.updateMeta({ currentIndex, questionTimes: next, bookmarkedQuestions });
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [phase, currentIndex, activeQuestions, userSelections, showFinishConfirmModal, showSwitchAuditModal, bookmarkedQuestions, engine]);

  // Keyboard Shortcuts during Active Quiz (A/B/C/D or 1/2/3/4 to answer, ArrowLeft/ArrowRight to navigate, F to bookmark)
  const keyDownHandlerRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keyDownHandlerRef.current = (e: KeyboardEvent) => {
    if (phase !== 'active' || !isOpen || showFinishConfirmModal) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const keyUpper = e.key.toUpperCase();
    if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && keyUpper === 'R')) {
      e.preventDefault();
      setShowFinishConfirmModal(true);
      return;
    }
    const q = activeQuestions[currentIndex];
    if (!q) return;
    if (['A', 'B', 'C', 'D'].includes(keyUpper) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!userSelections[String(q.displayNumber)] && q.options[keyUpper]) {
        e.preventDefault();
        handleSelectAnswer(q.displayNumber, keyUpper);
      }
    } else if (['1', '2', '3', '4'].includes(e.key) && !e.ctrlKey && !e.metaKey) {
      const letter = String.fromCharCode(64 + Number(e.key));
      if (!userSelections[String(q.displayNumber)] && q.options[letter]) {
        e.preventDefault();
        handleSelectAnswer(q.displayNumber, letter);
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setCurrentIndex(prev => Math.min(activeQuestions.length - 1, prev + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setCurrentIndex(prev => Math.max(0, prev - 1));
    } else if (keyUpper === 'F' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      toggleBookmark(q.displayNumber);
    }
  };
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keyDownHandlerRef.current(e);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void fetch('/api/quizzes/' + encodeURIComponent(paperCode))
      .then(r => r.json())
      .then(data => {
        if (data.quiz) {
          const practice = String(data.quiz.id).startsWith('practice-');
          setPreview({ title: data.quiz.title, count: data.quiz.questions.length, practice });
          if (!practice) {
            setSelectedDurationMin(data.quiz.durationMin || 45);
            setIsTimed(true);
          }
        }
      })
      .catch(() => undefined);
  }, [isOpen, paperCode]);

  useEffect(() => {
    if (!isOpen) {
      setPhase('setup');
      setCurrentIndex(0);
      setShowFinishConfirmModal(false);
      setSelectedHistoryAttempt(null);
      autoFinishedRef.current = false;
      retryDeadlineMonoRef.current = null;
      revokeDiagramBlobUrls();
      return;
    }
    void fetch('/api/auth/me')
      .then(r => r.json())
      .then(data => {
        if (data.user) setStudent(data.user);
      })
      .catch(() => undefined);
  }, [isOpen]);

  useEffect(() => () => {
    revokeDiagramBlobUrls();
  }, []);

  useEffect(() => {
    if (engine.auth) {
      engine.closeAuth();
      setPhase('auth');
    }
  }, [engine.auth, engine]);

  useEffect(() => {
    if (!isRetrySubsetMode) setTimeLeftSeconds(engine.remaining);
  }, [engine.remaining, isRetrySubsetMode]);

  useEffect(() => {
    setTabSwitchCount(engine.tabSwitchCount);
  }, [engine.tabSwitchCount]);

  // Track window departure and return timestamps locally for the audit modal.
  const tabLeftAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isOpen || phase !== 'active' || typeof document === 'undefined') {
      tabLeftAtRef.current = null;
      return;
    }
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (tabLeftAtRef.current === null) {
          tabLeftAtRef.current = Date.now();
        }
      } else if (tabLeftAtRef.current !== null) {
        const leftMs = tabLeftAtRef.current;
        const returnedMs = Date.now();
        tabLeftAtRef.current = null;
        const durationSeconds = Math.max(1, Math.round((returnedMs - leftMs) / 1000));
        setLastSwitchDuration(durationSeconds);
        setTabSwitchLogs(prev => [
          ...prev,
          {
            index: prev.length + 1,
            leftAt: new Date(leftMs).toLocaleTimeString(),
            returnedAt: new Date(returnedMs).toLocaleTimeString(),
            durationSeconds,
          },
        ]);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isOpen, phase]);

  const revealQuestionOnDemand = useCallback(
    (qId: string, encryptedBlob?: string, stemText?: string, currentOptions?: Record<string, string>) => {
      const decrypted = decryptQuestionReveal(qId, encryptedBlob);
      if (decrypted && decrypted.correctLetter) {
        return {
          correctOption: decrypted.correctLetters?.join(',') || decrypted.correctLetter,
          explanation: decrypted.explanation,
          optionFeedback: decrypted.optionFeedback,
          topicName: decrypted.unit || '',
        };
      }
      const norm = (s: string) => (s || '').replace(/\s+/g, ' ').trim();
      const propMatch = questions.find(question => question.id === qId)
        ?? questions.find(question => norm(question.questionText || (question as any).stem) === norm(stemText || ''));
      if (propMatch) {
        const sr = paperMetadata(propMatch.sourceRegion ?? propMatch);
        const rawChoices = paperChoices(sr.choices || sr.options);
        const rawCorrectKeys = paperScoringAnswers(sr, rawChoices);
        if (!rawCorrectKeys.length) return null;
        const optionLetter = (key: string) => {
          if (!currentOptions || !rawChoices[key] || norm(currentOptions[key]) === norm(rawChoices[key])) return key;
          const matches = Object.entries(currentOptions).filter(([, text]) => norm(text) === norm(rawChoices[key]));
          return matches.length === 1 ? matches[0][0] : undefined;
        };
        const matched = rawCorrectKeys.map(optionLetter);
        if (matched.some(letter => !letter)) return null;
        const fbMap: Record<string, string> = {};
        if (Array.isArray(sr.option_feedback)) {
          for (const item of sr.option_feedback) {
            if (!item?.key || !item?.reason) continue;
            const letter = optionLetter(String(item.key).toUpperCase());
            if (letter) fbMap[letter] = String(item.reason);
          }
        }
        return {
          correctOption: matched.join(','),
          explanation: sr.explanation || `The correct answer is (${matched[0]}) ${rawChoices[rawCorrectKeys[0]]}.`,
          optionFeedback: Object.keys(fbMap).length > 0 ? fbMap : undefined,
          topicName: propMatch.topics?.[0]?.topic?.name || '',
        };
      }
      return null;
    },
    [questions]
  );

  useEffect(() => {
    if (!engine.exam || isRetrySubsetMode) return;
    const initialSelections: Record<string, string> = Object.fromEntries(
      engine.exam.questions.flatMap((q, i) => {
        const payload = engine.exam?.answers[q.id]?.payload;
        if (!payload) return [];
        const selected = payload.selectedOptionId,
          optionIndex = q.options.findIndex(o => o.id === selected);
        const value =
          optionIndex >= 0
            ? String.fromCharCode(65 + optionIndex)
            : payload.selectedOptionIds?.length
              ? payload.selectedOptionIds.join(',')
              : payload.numericAnswer || payload.textAnswer || (payload.matchedPairs?.length ? 'Answered' : '');
        return value ? [[String(i + 1), value]] : [];
      })
    );

    const mapped = engine.exam.questions.map((q, i) => {
      const displayNumStr = String(i + 1);
      const optsRecord = Object.fromEntries(q.options.map((o, j) => [String.fromCharCode(65 + j), o.text]));
      const alreadyChosen = initialSelections[displayNumStr];
      const revealed = alreadyChosen ? revealQuestionOnDemand(q.id, q.encryptedReveal, q.stemText, optsRecord) : null;
      return {
        id: q.id,
        displayNumber: i + 1,
        originalQuestionNumber: String(q.orderIndex),
        questionText: q.stemText,
        questionType: q.questionType,
        marks: q.marks,
        diagramUrl: q.diagramUrl,
        options: optsRecord,
        encryptedReveal: q.encryptedReveal,
        correctOption: revealed?.correctOption || '',
        explanation: revealed?.explanation || '',
        optionFeedback: revealed?.optionFeedback,
        topicName: revealed?.topicName || '',
      };
    });
    setActiveQuestions(mapped);
    setFullPaperQuestions(mapped);
    setUserSelections(initialSelections);
    if (engine.exam.questionTimes && Object.keys(engine.exam.questionTimes).length > 0) {
      setQuestionTimes(engine.exam.questionTimes);
    }
    if (Array.isArray(engine.exam.bookmarkedQuestions)) {
      setBookmarkedQuestions(engine.exam.bookmarkedQuestions);
    }
    if (!forceNewAttempt && typeof engine.exam.currentIndex === 'number' && engine.exam.currentIndex > 0) {
      setCurrentIndex(Math.min(mapped.length - 1, engine.exam.currentIndex));
    }
    setLoadingQuizQuestions(false);
  }, [engine.exam, revealQuestionOnDemand, isRetrySubsetMode, forceNewAttempt]);

  // Launch Quiz: if an unfinished attempt exists, ask Continue vs Start Fresh
  const handleStartQuizClick = () => {
    setStartQuizError(null);
    if (savedResumeInfo && savedResumeInfo.answeredCount > 0) {
      setShowResumePromptModal(true);
      return;
    }
    launchQuizSession(false);
  };

  const launchQuizSession = (startFresh: boolean) => {
    setShowResumePromptModal(false);
    setIsRetrySubsetMode(false);
    autoFinishedRef.current = false;
    retryDeadlineMonoRef.current = null;
    setForceNewAttempt(startFresh);
    if (startFresh) {
      setUserSelections({});
      setQuestionTimes({});
      setBookmarkedQuestions([]);
      setCurrentIndex(0);
      setSavedResumeInfo(null);
    }
    setQuizStartTime(Date.now());
    setLoadingQuizQuestions(true);
    // Signed-out learners start a local attempt; it is replayed into the database after sign-in.
    setPhase('active');
  };

  // Smart Practice Mode: Retry ONLY Incorrect & Unattempted Questions
  const handleStartRetryIncorrectAndUnattempted = (sourceQuestions?: AttemptQuestionReview[]) => {
    const baseList = fullPaperQuestions.length > 0 ? fullPaperQuestions : activeQuestions;
    const targetNums = new Set<number>();
    if (sourceQuestions && sourceQuestions.length > 0) {
      for (const sq of sourceQuestions) {
        if (!sq.isCorrect) targetNums.add(Number(sq.originalQuestionNumber || sq.displayNumber));
      }
    } else {
      for (const aq of baseList) {
        const chosen = userSelections[String(aq.displayNumber)];
        const rev = aq.correctOption
          ? { correctOption: aq.correctOption }
          : revealQuestionOnDemand(aq.id, aq.encryptedReveal, aq.questionText, aq.options);
        if (!chosen || !rev?.correctOption.split(',').includes(chosen)) {
          targetNums.add(Number(aq.originalQuestionNumber || aq.displayNumber));
        }
      }
    }

    const filtered = baseList
      .filter(q => targetNums.has(Number(q.originalQuestionNumber || q.displayNumber)))
      .map((q, idx) => ({
        ...q,
        displayNumber: idx + 1,
        correctOption: '',
        explanation: '',
      }));

    if (filtered.length === 0) return;
    const retrySeconds = Math.max(10, filtered.length * 2) * 60;
    autoFinishedRef.current = false;
    retryDeadlineMonoRef.current = performance.now() + retrySeconds * 1000;
    setIsRetrySubsetMode(true);
    setActiveQuestions(filtered);
    setUserSelections({});
    setQuestionTimes({});
    setBookmarkedQuestions([]);
    setCurrentIndex(0);
    setQuizStartTime(Date.now());
    setTimeLeftSeconds(retrySeconds);
    setPhase('active');
  };

  const toggleBookmark = (displayNum: number) => {
    setBookmarkedQuestions(prev => {
      const next = prev.includes(displayNum) ? prev.filter(n => n !== displayNum) : [...prev, displayNum];
      engine.updateMeta({ currentIndex, questionTimes, bookmarkedQuestions: next });
      return next;
    });
  };

  const handleSelectAnswer = (displayNum: number, optionKey: string) => {
    const index = displayNum - 1;
    const targetAq = activeQuestions[index];
    if (!targetAq) return;

    // 1. Immediately lock selection in UI state & decrypt only this question's reveal in <0.15ms
    setUserSelections(prev => ({ ...prev, [String(displayNum)]: optionKey }));
    setActiveQuestions(prev =>
      prev.map((aq, idx) => {
        if (idx !== index || aq.correctOption) return aq;
        const revealed = revealQuestionOnDemand(aq.id, aq.encryptedReveal, aq.questionText, aq.options);
        if (!revealed) return aq;
        return {
          ...aq,
          correctOption: revealed.correctOption,
          explanation: revealed.explanation,
          optionFeedback: revealed.optionFeedback,
          topicName: revealed.topicName || aq.topicName,
        };
      })
    );

    if (isRetrySubsetMode) return;

    // 2. Persist to IndexedDB & debounced background sync
    const question = engine.exam?.questions[index];
    const optionIndex = optionKey.charCodeAt(0) - 65;
    if (!question) return;
    const id = question.options[optionIndex]?.id;
    if (!id) return;

    if (question.questionType === 'MCQ_MULTIPLE') {
      const selected = engine.exam?.answers[question.id]?.payload.selectedOptionIds || [];
      engine.answer(index, {
        selectedOptionIds: selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id],
      });
    } else {
      engine.answer(index, { selectedOptionId: id });
    }
    engine.updateMeta({ currentIndex, questionTimes, bookmarkedQuestions });
  };

  // 0 ms Instant Local Score & Analytics Calculation on Finish
  const handleConfirmFinishQuiz = async (automatic = false) => {
    setShowFinishConfirmModal(false);
    setSubmitting(true);

    // 1. Decrypt all questions locally in <1ms so we can show both Attempted Score and Total Score in 0ms!
    const totalQuestions = activeQuestions.length || 40;
    let attemptedCount = 0;
    let correctCount = 0;
    let totalScore = 0;
    let totalMarks = 0;
    let totalTimeSpentOnAttempted = 0;
    let peerAvgSum = 0;

    const topicMap = new Map<
      string,
      { topicName: string; totalQuestions: number; attemptedQuestions: number; correctQuestions: number; totalTimeSec: number }
    >();

    const reviewedQuestions: AttemptQuestionReview[] = [];
    const updatedActive: ShuffledQuestion[] = [];

    for (const q of activeQuestions) {
      const dStr = String(q.displayNumber);
      const chosenKey = userSelections[dStr];
      const isAttempted = Boolean(chosenKey);
      const revealed = q.correctOption
        ? {
            correctOption: q.correctOption,
            explanation: q.explanation,
            optionFeedback: q.optionFeedback,
            topicName: q.topicName,
          }
        : revealQuestionOnDemand(q.id, q.encryptedReveal, q.questionText, q.options);

      const acceptedKeys = (revealed?.correctOption || '').split(',').filter(Boolean);
      const correctKey = acceptedKeys[0] || '';
      const correctOptionsText = acceptedKeys.map(key => `(${key}) ${q.options[key] || ''}`).join(' or ');
      const expl = revealed?.explanation || 'Review the worked explanation or official marking scheme where published.';
      const optFb = revealed?.optionFeedback;
      const unitTitle = revealed?.topicName || q.topicName || 'General';
      const isRight = isAttempted && acceptedKeys.includes(chosenKey);
      const marks = q.marks || 1;
      const scoreAwarded = isRight ? marks : 0;

      totalMarks += marks;
      if (isAttempted) {
        attemptedCount++;
        if (isRight) {
          correctCount++;
          totalScore += marks;
        }
      }

      const qTelemetry =
        paperAnalytics?.questionStats?.[String(q.originalQuestionNumber || q.displayNumber)] ||
        getBaselineQuestionTelemetry(paperCode, q.originalQuestionNumber || q.displayNumber, correctKey, Boolean(q.diagramUrl), q.difficulty);

      const timeSpentSec = Math.max(isAttempted ? 2 : 0, questionTimes[dStr] || (isAttempted ? 18 : 0));
      if (isAttempted) {
        totalTimeSpentOnAttempted += timeSpentSec;
      }
      peerAvgSum += qTelemetry.peerAvgTimeSec;

      let timeTag: AttemptQuestionReview['timeTag'] = 'NORMAL';
      if (isAttempted && !isRight && timeSpentSec <= 8) timeTag = 'RUSHED_ERROR';
      else if (isAttempted && !isRight && timeSpentSec >= Math.max(55, qTelemetry.peerAvgTimeSec * 1.4)) timeTag = 'CONCEPT_GAP';
      else if (isAttempted && isRight && timeSpentSec <= qTelemetry.peerAvgTimeSec * 0.75) timeTag = 'FAST_MASTER';

      const whyInc =
        isAttempted && !isRight && chosenKey
          ? optFb?.[chosenKey] ||
            `Option (${chosenKey}) does not satisfy the required physical principle or mathematical relationship.`
          : undefined;

      // Aggregate by Unit / Chapter
      const tStat = topicMap.get(unitTitle) || {
        topicName: unitTitle,
        totalQuestions: 0,
        attemptedQuestions: 0,
        correctQuestions: 0,
        totalTimeSec: 0,
      };
      tStat.totalQuestions += 1;
      if (isAttempted) tStat.attemptedQuestions += 1;
      if (isRight) tStat.correctQuestions += 1;
      tStat.totalTimeSec += timeSpentSec;
      topicMap.set(unitTitle, tStat);

      reviewedQuestions.push({
        displayNumber: q.displayNumber,
        originalQuestionNumber: q.originalQuestionNumber,
        questionText: q.questionText,
        diagramUrl: q.diagramUrl,
        options: q.options,
        selectedOption: chosenKey,
        selectedText: chosenKey ? `(${chosenKey}) ${q.options[chosenKey] || ''}` : 'Unattempted',
        correctOption: correctOptionsText,
        isCorrect: isRight,
        isAttempted,
        marks,
        scoreAwarded,
        timeSpentSec,
        peerAvgTimeSec: qTelemetry.peerAvgTimeSec,
        optionDistribution: qTelemetry.optionDistribution,
        timeTag,
        explanation: expl,
        optionFeedback: optFb,
        acceptedOptions: acceptedKeys,
        whyIncorrect: whyInc,
        topicName: unitTitle,
      });

      updatedActive.push({
        ...q,
        correctOption: correctOptionsText,
        selectedText: chosenKey ? `(${chosenKey}) ${q.options[chosenKey] || ''}` : 'Not answered',
        explanation: expl,
        optionFeedback: optFb,
        topicName: unitTitle,
        serverScore: scoreAwarded,
        serverMarks: marks,
        whyIncorrect: whyInc,
      });
    }

    const unattemptedCount = Math.max(0, totalQuestions - attemptedCount);
    const incorrectCount = Math.max(0, attemptedCount - correctCount);
    const attemptedAccuracyPct = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    const overallPercentage = totalMarks > 0 ? Math.round((totalScore / totalMarks) * 100) : 0;
    const elapsedWallSec = Math.max(5, Math.round((Date.now() - quizStartTime) / 1000));
    const totalTimeSec = totalTimeSpentOnAttempted > 0 ? totalTimeSpentOnAttempted : elapsedWallSec;
    const avgTimePerAttemptedSec = attemptedCount > 0 ? Math.round(totalTimeSec / attemptedCount) : 0;
    const peerAvgTimePerQuestionSec = Math.round(peerAvgSum / Math.max(1, totalQuestions));

    const compositeIndex = computeCompositeIndex(totalScore, totalTimeSec, selectedDurationMin * 60);
    const quadrantLabel = classifySpeedAccuracyQuadrant(
      attemptedAccuracyPct,
      avgTimePerAttemptedSec,
      peerAvgTimePerQuestionSec
    );

    // Estimate initial percentile before server response
    const estPercentile = Math.max(
      5,
      Math.min(99.8, Number((overallPercentage * 0.85 + (attemptedAccuracyPct * 0.14)).toFixed(1)))
    );
    const estSpeedPercentile = Math.max(
      8,
      Math.min(
        99.5,
        Number(
          (
            (1 - Math.min(1.6, avgTimePerAttemptedSec / Math.max(15, peerAvgTimePerQuestionSec * 1.6))) *
            98
          ).toFixed(1)
        )
      )
    );

    const chapterStats = Array.from(topicMap.values()).map(cs => ({
      ...cs,
      accuracyPercentage: cs.totalQuestions > 0 ? Math.round((cs.correctQuestions / cs.totalQuestions) * 100) : 0,
      attemptedAccuracyPercentage:
        cs.attemptedQuestions > 0 ? Math.round((cs.correctQuestions / cs.attemptedQuestions) * 100) : 0,
      avgTimeSec: cs.attemptedQuestions > 0 ? Math.round(cs.totalTimeSec / cs.attemptedQuestions) : 0,
      recommendation:
        cs.correctQuestions < cs.totalQuestions
          ? 'Review chapter notes and retry missed questions.'
          : 'Strong mastery achieved in this unit.',
    }));

    const weakTopics = chapterStats.filter(cs => cs.accuracyPercentage < 75);

    const attemptNumber = attemptHistory.length + 1;
    const nowIso = new Date().toISOString();
    const guestAttempt = Boolean(engine.exam?.guest);
    const attemptEntry: AttemptHistoryEntry = {
      attemptId: engine.exam?.id || `local-${Date.now()}`,
      attemptNumber,
      paperCode,
      paperTitle,
      studentName: student?.name || 'Candidate',
      startedAt: new Date(quizStartTime).toISOString(),
      submittedAt: nowIso,
      totalQuestions,
      attemptedCount,
      unattemptedCount,
      correctCount,
      incorrectCount,
      score: totalScore,
      totalMarks,
      attemptedAccuracyPct,
      overallPercentage,
      totalTimeSec,
      avgTimePerAttemptedSec,
      peerAvgTimePerQuestionSec,
      compositeIndex,
      percentile: estPercentile,
      speedPercentile: estSpeedPercentile,
      quadrantLabel,
      tabSwitchCount,
      isPartial: unattemptedCount > 0,
      isRetryIncorrectMode: isRetrySubsetMode,
      questions: reviewedQuestions,
      guest: guestAttempt || undefined,
      expiresAt: guestAttempt ? new Date(Date.now() + GUEST_RETENTION_MS).toISOString() : undefined,
    };

    // Update UI in 0ms!
    setActiveQuestions(updatedActive);
    setCompletionData({
      pending: false,
      score: totalScore,
      totalMarks,
      percentage: overallPercentage,
      attemptedCount,
      unattemptedCount,
      correctCount,
      incorrectCount,
      attemptedAccuracyPct,
      totalTimeSec,
      avgTimePerAttemptedSec,
      peerAvgTimePerQuestionSec,
      compositeIndex,
      percentile: estPercentile,
      speedPercentile: estSpeedPercentile,
      quadrantLabel,
      attemptNumber,
      isPartial: unattemptedCount > 0,
      studentName: student?.name || 'Candidate',
      submittedAt: nowIso,
      tabSwitchCount,
      canRetake: true,
      canViewCorrectAnswers: true,
      weakTopics,
      chapterStats,
      reviewedQuestions,
      incorrectQuestions: reviewedQuestions.filter(rq => rq.isAttempted && !rq.isCorrect),
      dynamicMessage:
        unattemptedCount > 0
          ? `Quiz finished after ${attemptedCount} of ${totalQuestions} questions. You scored ${correctCount}/${attemptedCount} (${attemptedAccuracyPct}% accuracy) on the questions you attempted!`
          : overallPercentage >= 80
            ? 'Outstanding performance! Your accuracy and speed place you in the top tier.'
            : 'Assessment completed. Review your per-question time and explanations below.',
    });
    setReviewFilter(unattemptedCount > 0 && attemptedCount > 0 ? 'attempted' : 'all');
    setActiveResultTab('review');
    setSavedResumeInfo(null);
    setPhase('completed');
    setSubmitting(false);

    // Save to IndexedDB Attempt History
    const updatedHistory = await saveAttemptHistory(paperCode, attemptEntry);
    setAttemptHistory(updatedHistory);

    // Post per-question timing & score to Analytics/Leaderboard endpoint in background.
    // Guest attempts stay on this device until they are replayed after sign-in.
    if (!guestAttempt)
      void fetch('/api/quizzes/' + encodeURIComponent(paperCode) + '/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student?.id || engine.exam?.studentId || 'local-candidate',
          studentName: student?.name || 'You (Candidate)',
          attemptNumber,
          score: totalScore,
          totalMarks,
          attemptedCount,
          totalTimeSec,
          questionTimings: reviewedQuestions
            .filter(rq => rq.isAttempted)
            .map(rq => ({
              questionNumber: rq.originalQuestionNumber || rq.displayNumber,
              timeSpentSec: rq.timeSpentSec,
              selectedOption: rq.selectedOption,
              isCorrect: rq.isCorrect,
            })),
        }),
      })
        .then(r => r.json())
        .then(data => {
          if (data?.success && data.analytics) {
            setPaperAnalytics(data.analytics);
            setCompletionData((prev: any) =>
              prev
                ? {
                    ...prev,
                    percentile: data.percentile ?? prev.percentile,
                    speedPercentile: data.speedPercentile ?? prev.speedPercentile,
                    userRank: data.userRank,
                    quadrantLabel: data.quadrantLabel ?? prev.quadrantLabel,
                  }
                : prev
            );
          }
        })
        .catch(() => undefined);

    // Sync the final submission, then read the percentile the server computes from graded first attempts.
    // A client-posted score must never decide a percentile.
    if (!isRetrySubsetMode && engine.exam) {
      if (guestAttempt) {
        // Marks the local attempt finished and asks any signed-in tab to replay it.
        if (!engine.submitted) void engine.submit(automatic || engine.remaining <= 0);
        return;
      }
      const { quizId, id: attemptId } = engine.exam;
      const alreadySubmitted = Boolean(engine.submitted);
      void (async () => {
        try {
          if (!alreadySubmitted) {
            await engine.submit(automatic || engine.remaining <= 0);
          }
          for (let poll = 0; poll < 5; poll++) {
            const response = await fetch(`/api/quizzes/${encodeURIComponent(quizId)}/analytics?attemptId=${encodeURIComponent(attemptId)}`);
            if (response.status === 202) {
              await new Promise(resolve => setTimeout(resolve, 2000));
              continue;
            }
            if (!response.ok) break;
            const data = await response.json();
            if (data.success) {
              setCompletionData((prev: any) => prev ? { ...prev, percentile: data.percentile, verifiedSampleSize: data.sampleSize } : prev);
              const history = await saveAttemptHistory(paperCode, { ...attemptEntry, percentile: data.percentile ?? 0, verifiedSampleSize: data.sampleSize });
              setAttemptHistory(history);
            }
            break;
          }
        } catch {
          // Submission failures surface through the engine's own state.
        }
      })();
    }
  };

  const handleConfirmFinishQuizRef = useRef(handleConfirmFinishQuiz);
  handleConfirmFinishQuizRef.current = handleConfirmFinishQuiz;

  // Transition UI automatically when useSecureExam auto-submits on deadline expiry.
  useEffect(() => {
    if (!isOpen || phase !== 'active' || isRetrySubsetMode || !engine.submitted || autoFinishedRef.current) return;
    autoFinishedRef.current = true;
    void handleConfirmFinishQuizRef.current(true);
  }, [isOpen, phase, isRetrySubsetMode, engine.submitted]);

  // Monotonic countdown for Smart Retry subset practice (where useSecureExam is inactive).
  useEffect(() => {
    if (!isOpen || phase !== 'active' || !isRetrySubsetMode || !isTimed) return;
    const tick = () => {
      if (retryDeadlineMonoRef.current === null) return;
      const seconds = remainingSecondsFromMono(retryDeadlineMonoRef.current);
      setTimeLeftSeconds(seconds);
      if (seconds <= 0 && !autoFinishedRef.current) {
        autoFinishedRef.current = true;
        void handleConfirmFinishQuizRef.current(true);
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [isOpen, phase, isRetrySubsetMode, isTimed]);

  const dismissScreenshotDefense = () => {
    setScreenshotAlert(false);
    setIsFocusLost(false);
    setIsWindowMasked(false);
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      setIsFullscreen(Boolean(document.fullscreenElement));
    } catch {}
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDurationShort = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  };

  const currentQ = activeQuestions[currentIndex];
  const currentSelected = currentQ ? userSelections[currentQ.displayNumber.toString()] : null;
  const isAnswered = Boolean(currentSelected) && Boolean(currentQ?.correctOption);
  const currentCorrectKeys = currentQ?.correctOption.split(',').filter(Boolean) ?? [];
  const isCurrentCorrect = isAnswered && currentSelected !== null && currentCorrectKeys.includes(currentSelected);
  const currentQTimeSec = currentQ ? questionTimes[String(currentQ.displayNumber)] || 0 : 0;
  const currentQTelemetry = currentQ
    ? paperAnalytics?.questionStats?.[String(currentQ.originalQuestionNumber || currentQ.displayNumber)] ||
      getBaselineQuestionTelemetry(
        paperCode,
        currentQ.originalQuestionNumber || currentQ.displayNumber,
        currentCorrectKeys[0] || 'B',
        Boolean(currentQ.diagramUrl),
        currentQ.difficulty
      )
    : null;

  const totalAwayTime = tabSwitchLogs.reduce((acc, cur) => acc + cur.durationSeconds, 0);

  // Live Attempted Score counter during active quiz
  const liveAttemptedStats = React.useMemo(() => {
    let attempted = 0;
    let correct = 0;
    for (const q of activeQuestions) {
      const sel = userSelections[String(q.displayNumber)];
      if (sel) {
        attempted++;
        if (q.correctOption.split(',').includes(sel)) correct++;
      }
    }
    return {
      attempted,
      unattempted: Math.max(0, activeQuestions.length - attempted),
      correct,
      accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
    };
  }, [activeQuestions, userSelections]);

  if (!isOpen) return null;

  const isFullScreenPhase = phase === 'active' || phase === 'completed';

  return (
    <>
      {/* Global CSS to prevent printing, manage single scrollbar, and smooth GPU transitions */}
      <style jsx global>{`
        @media print {
          body, #quiz-modal-container, #aku-active-quiz-content {
            display: none !important;
            visibility: hidden !important;
            opacity: 0 !important;
          }
        }
        #quiz-modal-container {
          overflow: hidden !important;
          scrollbar-width: none !important;
        }
        #quiz-modal-container::-webkit-scrollbar {
          display: none !important;
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none !important;
        }
        .no-scrollbar {
          -ms-overflow-style: none !important;
          scrollbar-width: none !important;
        }
        .aku-single-scroll {
          scrollbar-width: thin;
          scrollbar-color: #cbd5e1 transparent;
        }
        .aku-single-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .aku-single-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .aku-single-scroll::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 9999px;
        }
        .aku-single-scroll::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
        @keyframes akuSlideFadeIn {
          from {
            opacity: 0;
            transform: translate3d(10px, 0, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        .aku-question-animate {
          animation: akuSlideFadeIn 0.16s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform, opacity;
        }
      `}</style>

      {/* Synchronous Hidden Textarea for Instant Clipboard Overwrite */}
      <textarea
        id="aku-clipboard-poison-textarea"
        readOnly
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: '-9999px',
          left: '-9999px',
          width: '1px',
          height: '1px',
          opacity: 0,
          pointerEvents: 'none'
        }}
        value={`[Rise Learner Practice Assessment]\nScreen capture is paused during timed practice.\nStudent: ${student?.name || 'Practice Student'}\nPaper: ${paperCode}\nTimestamp: ${new Date().toLocaleString()}`}
      />

      {/* LIGHT SCREENSHOT & PRIVACY SHIELD */}
      <div
        id="aku-fullscreen-blackout"
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(248, 250, 252, 0.97)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          zIndex: 99999999,
          display: screenshotAlert ? 'flex' : 'none',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#0f172a',
          textAlign: 'center',
          padding: '1.5rem',
          opacity: screenshotAlert ? 1 : 0,
          pointerEvents: screenshotAlert ? 'all' : 'none',
          transition: 'opacity 0.12s ease'
        }}
        onClick={dismissScreenshotDefense}
      >
        <div
          style={{
            background: '#ffffff',
            borderRadius: '20px',
            padding: '2.5rem 2rem',
            maxWidth: '460px',
            width: '92%',
            boxShadow: '0 20px 45px -10px rgba(0, 0, 0, 0.08), 0 4px 12px rgba(0,0,0,0.03)',
            border: '1.5px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{
            width: '76px',
            height: '76px',
            borderRadius: '50%',
            background: '#ecfdf5',
            border: '2px solid #a7f3d0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1.25rem',
            color: '#0b5e4a',
            boxShadow: '0 4px 14px rgba(11, 94, 74, 0.12)'
          }}>
            <ShieldCheck size={42} strokeWidth={2.2} />
          </div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem 0', letterSpacing: '-0.02em' }}>
            Screen Protected
          </h2>
          <p style={{ fontSize: '0.94rem', color: '#64748b', maxWidth: '380px', lineHeight: 1.6, margin: '0 0 1.25rem 0' }}>
            Examination content is protected. Screen capture shortcuts and external overlays are paused during your quiz.
          </p>
          <button
            type="button"
            onClick={dismissScreenshotDefense}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '12px 28px',
              background: '#0b5e4a',
              border: 'none',
              borderRadius: '10px',
              color: '#ffffff',
              fontSize: '0.94rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Eye size={17} /> Resume Quiz
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* BACK-BUTTON LOCK & "FINISH QUIZ FIRST" CONFIRMATION POPUP                 */}
      {/* ========================================================================= */}
      {showFinishConfirmModal && phase === 'active' && (
        <div
          className={`rise-ui ${styles.promptOverlay}`}
          onClick={() => setShowFinishConfirmModal(false)}
        >
          <div className={styles.promptBox} onClick={e => e.stopPropagation()}>
            <div className={styles.promptHead}>
              <span className={styles.stamp}>Navigation locked during exam</span>
              <h3 className={styles.promptTitle}>Finish and submit?</h3>
            </div>

            <p className={styles.promptBody}>
              You cannot go back while the examination is active.
              {liveAttemptedStats.unattempted > 0
                ? ' Your score will be calculated for both the questions you attempted and the full paper.'
                : ' You have answered all questions in this assessment.'}
            </p>

            {/* Live Progress Summary inside Confirmation Modal */}
            <div className={styles.promptStats}>
              <div className={styles.stat}>
                <span className={styles.label}>Attempted</span>
                <div className={styles.statValue}>
                  {liveAttemptedStats.attempted} / {activeQuestions.length}
                </div>
              </div>
              <div className={styles.stat}>
                <span className={styles.label}>Unattempted</span>
                <div className={styles.statValue}>{liveAttemptedStats.unattempted}</div>
              </div>
              <div className={styles.stat}>
                <span className={styles.label}>Current score</span>
                <div className={styles.statValue}>
                  {liveAttemptedStats.correct}/{liveAttemptedStats.attempted || 0} ({liveAttemptedStats.accuracy}%)
                </div>
              </div>
            </div>

            <div className={styles.promptActions}>
              <button type="button" onClick={() => setShowFinishConfirmModal(false)} className={styles.quiet}>
                Keep going
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmFinishQuiz(false)}
                disabled={submitting}
                className={styles.primary}
              >
                {submitting ? 'Submitting…' : 'Finish and view score'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* "CONTINUE WHERE YOU LEFT OFF" VS "START FROM BEGINNING" MODAL             */}
      {/* ========================================================================= */}
      {showResumePromptModal && savedResumeInfo && (
        <div
          className={`rise-ui ${styles.promptOverlay}`}
          onClick={() => setShowResumePromptModal(false)}
        >
          <div className={styles.promptBox} onClick={e => e.stopPropagation()}>
            <div className={styles.promptHead}>
              <span className={styles.stamp}>Saved progress found</span>
              <h3 className={styles.promptTitle}>Continue or start over?</h3>
            </div>

            <p className={styles.promptBody}>
              You have an unfinished attempt for <strong>{paperTitle}</strong> with{' '}
              <strong>{savedResumeInfo.answeredCount} of {savedResumeInfo.totalCount} questions</strong> answered.
            </p>

            <div className={styles.choiceStack}>
              <button
                type="button"
                onClick={() => launchQuizSession(false)}
                className={`${styles.choice} ${styles.choiceGo}`}
              >
                <div>
                  <div className={styles.choiceMain}>Continue from question {savedResumeInfo.lastQuestionNum}</div>
                  <p className={styles.choiceNote}>
                    Restores {savedResumeInfo.answeredCount} locked answers and {savedResumeInfo.remainingMinutes}m on the clock
                  </p>
                </div>
                <ArrowRight size={18} aria-hidden="true" />
              </button>

              <button type="button" onClick={() => launchQuizSession(true)} className={styles.choice}>
                <div>
                  <div className={styles.choiceMain}>Start fresh from question 1</div>
                  <p className={styles.choiceNote}>Clears previous selections and begins a new timed attempt</p>
                </div>
                <RotateCcw size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        {...dialogProps}
        id="quiz-modal-container"
        className={`rise-ui ${styles.overlay}${isFullScreenPhase ? ` ${styles.overlayFull}` : ''}`}
      >
        <div
          id="quiz-modal-card"
          className={`${styles.shell}${isFullScreenPhase ? ` ${styles.shellFull}` : ''}${phase === 'active' ? ` ${styles.shellActive}` : ''}`}
        >
          {/* Top Status & Offline Diagram Cache Readiness Strip during Active Quiz */}
          {phase === 'active' && (
            <div role="status" className={styles.syncStrip}>
              <div className={styles.syncStatus}>
                {engine.error ||
                  engine.notice ||
                  (engine.saving
                    ? 'Saving answers…'
                    : engine.pending
                      ? engine.pending + ' answers pending synchronization'
                      : engine.guest
                        ? 'Guest attempt · saved on this device'
                        : engine.exam || isRetrySubsetMode
                          ? isRetrySubsetMode ? 'Retry practice' : 'Answers synced to your account'
                          : 'Loading saved assessment…')}
                {engine.error && (
                  <button onClick={engine.reload} className={styles.textButton} style={{ marginLeft: 12 }}>
                    Retry
                  </button>
                )}
              </div>

              <div className={styles.syncRight}>
                {diagramCacheProgress.totalDiagrams > 0 && (
                  <span className={`${styles.badge}${diagramCacheProgress.ready ? ` ${styles.badgeReady}` : ''}`}>
                    {diagramCacheProgress.ready
                      ? `Offline ready — ${diagramCacheProgress.totalDiagrams} diagrams cached`
                      : `Caching diagrams ${diagramCacheProgress.cachedCount}/${diagramCacheProgress.totalDiagrams}`}
                  </span>
                )}
                <span className={styles.liveScore}>
                  <span className={styles.liveScoreLabel}>Attempted </span>
                  <strong>{liveAttemptedStats.correct}/{liveAttemptedStats.attempted}</strong> ({liveAttemptedStats.accuracy}%)
                </span>
              </div>
            </div>
          )}

          {/* Global Close Button (In active mode, triggers the Finish Confirmation modal) */}
          {phase !== 'active' && (
            <button
              aria-label="Close assessment"
              onClick={onClose}
              className={styles.close}
            >
              <X size={18} />
            </button>
          )}

          {/* PHASE 1: STUDENT AUTHENTICATION GATE */}
          <AuthModal
            isOpen={phase === 'auth'}
            onClose={() => setPhase('setup')}
            onSuccess={user => {
              setStudent(user);
              setPhase('active');
            }}
          />

          {/* ========================================================================= */}
          {/* PHASE 2: QUIZ SETUP, RESUME BANNER, & SINGLE-ROW ATTEMPT HISTORY          */}
          {/* ========================================================================= */}
          {phase === 'setup' && (
            <div className={`exam-phase-panel ${styles.setup}`} data-quiz-setup>
              <div className={styles.setupHead}>
                <span className={styles.stamp}>{displayCode} · Quiz setup</span>
                <h2 className={styles.setupTitle}>{paperTitle}</h2>
              </div>

              {/* Unfinished Attempt Quick-Resume Banner */}
              {savedResumeInfo && savedResumeInfo.answeredCount > 0 && (
                <div className={styles.resume}>
                  <div>
                    <span className={styles.label}>Resume unfinished attempt</span>
                    <p className={styles.resumeLine}>
                      Question {savedResumeInfo.lastQuestionNum} of {savedResumeInfo.totalCount} · {savedResumeInfo.answeredCount} answered · {savedResumeInfo.remainingMinutes}m left
                    </p>
                  </div>
                  <div className={styles.resumeActions}>
                    <button
                      type="button"
                      onClick={() => launchQuizSession(false)}
                      className={`${styles.primary} ${styles.small}`}
                    >
                      Continue where I left off
                    </button>
                    <button
                      type="button"
                      onClick={() => launchQuizSession(true)}
                      className={`${styles.quiet} ${styles.small}`}
                    >
                      Start fresh
                    </button>
                  </div>
                </div>
              )}

              {/* SINGLE-ROW GROUPED ATTEMPT HISTORY (Click any attempt pill to view its full details) */}
              {attemptHistory.length > 0 && (
                <div className={`${styles.panel} ${styles.block}`}>
                  <div className={styles.panelHead}>
                    <div className={styles.panelTitle}>
                      <Trophy aria-hidden="true" size={15} />
                      <span>Your {attemptHistory.length} attempts on {displayCode} — tap one to inspect</span>
                    </div>
                    {selectedHistoryAttempt && (
                      <button
                        type="button"
                        onClick={() => setSelectedHistoryAttempt(null)}
                        className={styles.textButton}
                      >
                        Hide details
                      </button>
                    )}
                  </div>

                  {/* Single Horizontal Row of Attempt Pills */}
                  <div className={`no-scrollbar ${styles.attemptRow}`}>
                    {attemptHistory.map(att => {
                      const isSelected = selectedHistoryAttempt?.attemptId === att.attemptId;
                      return (
                        <button
                          key={att.attemptId}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedHistoryAttempt(isSelected ? null : att)}
                          className={`${styles.attempt}${isSelected ? ` ${styles.attemptOn}` : ''}`}
                        >
                          <span className={styles.attemptNum}>#{att.attemptNumber}</span>
                          <span>
                            <span className={styles.attemptScore}>
                              {att.isPartial
                                ? `${att.correctCount}/${att.attemptedCount} attempted (${att.attemptedAccuracyPct}%) · ${att.score}/${att.totalMarks} total`
                                : `${att.score}/${att.totalMarks} (${att.overallPercentage}%)`}
                            </span>
                            <span className={styles.meta} style={{ display: 'block' }}>
                              {formatDurationShort(att.totalTimeSec)}{(att.verifiedSampleSize ?? 0) >= MIN_PERCENTILE_ATTEMPTS ? ` · ${att.percentile}th %ile` : ''}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Expandable Attempt Details Drawer when a user clicks an attempt pill */}
                  {selectedHistoryAttempt && (
                    <div className={styles.detail}>
                      <div className={styles.detailHead}>
                        <div>
                          <span className={styles.stamp}>
                            Attempt #{selectedHistoryAttempt.attemptNumber} breakdown
                          </span>
                          <span className={styles.meta} style={{ marginLeft: 8 }}>
                            {new Date(selectedHistoryAttempt.submittedAt).toLocaleString()}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCompletionData({
                              pending: false,
                              score: selectedHistoryAttempt.score,
                              totalMarks: selectedHistoryAttempt.totalMarks,
                              percentage: selectedHistoryAttempt.overallPercentage,
                              attemptedCount: selectedHistoryAttempt.attemptedCount,
                              unattemptedCount: selectedHistoryAttempt.unattemptedCount,
                              correctCount: selectedHistoryAttempt.correctCount,
                              incorrectCount: selectedHistoryAttempt.incorrectCount,
                              attemptedAccuracyPct: selectedHistoryAttempt.attemptedAccuracyPct,
                              totalTimeSec: selectedHistoryAttempt.totalTimeSec,
                              avgTimePerAttemptedSec: selectedHistoryAttempt.avgTimePerAttemptedSec,
                              peerAvgTimePerQuestionSec: selectedHistoryAttempt.peerAvgTimePerQuestionSec,
                              compositeIndex: selectedHistoryAttempt.compositeIndex,
                              percentile: selectedHistoryAttempt.percentile,
                              speedPercentile: selectedHistoryAttempt.speedPercentile,
                              quadrantLabel: selectedHistoryAttempt.quadrantLabel,
                              attemptNumber: selectedHistoryAttempt.attemptNumber,
                              isPartial: selectedHistoryAttempt.isPartial,
                              studentName: selectedHistoryAttempt.studentName,
                              submittedAt: selectedHistoryAttempt.submittedAt,
                              tabSwitchCount: selectedHistoryAttempt.tabSwitchCount,
                              canRetake: true,
                              canViewCorrectAnswers: true,
                              weakTopics: [],
                              reviewedQuestions: selectedHistoryAttempt.questions,
                              incorrectQuestions: selectedHistoryAttempt.questions.filter(q => q.isAttempted && !q.isCorrect),
                              dynamicMessage: `Viewing saved report for Attempt #${selectedHistoryAttempt.attemptNumber}.`,
                            });
                            setPhase('completed');
                          }}
                          className={`${styles.primary} ${styles.small}`}
                        >
                          Open full question review
                        </button>
                      </div>

                      <div className={styles.statGrid}>
                        <div className={styles.stat}>
                          <span className={styles.label}>Attempted score</span>
                          <div className={`${styles.statValue} ${styles.statValueRight}`}>
                            {selectedHistoryAttempt.correctCount}/{selectedHistoryAttempt.attemptedCount} ({selectedHistoryAttempt.attemptedAccuracyPct}%)
                          </div>
                        </div>
                        <div className={styles.stat}>
                          <span className={styles.label}>Total paper score</span>
                          <div className={styles.statValue}>
                            {selectedHistoryAttempt.score}/{selectedHistoryAttempt.totalMarks} ({selectedHistoryAttempt.overallPercentage}%)
                          </div>
                        </div>
                        <div className={styles.stat}>
                          <span className={styles.label}>Avg time / Q</span>
                          <div className={styles.statValue}>
                            {selectedHistoryAttempt.avgTimePerAttemptedSec}s <span className={styles.meta}>(peer {selectedHistoryAttempt.peerAvgTimePerQuestionSec}s)</span>
                          </div>
                        </div>
                        {(selectedHistoryAttempt.verifiedSampleSize ?? 0) >= MIN_PERCENTILE_ATTEMPTS && (
                          <div className={styles.stat}>
                            <span className={styles.label}>Percentile</span>
                            <div className={`${styles.statValue} ${styles.statValueRight}`}>
                              {selectedHistoryAttempt.percentile}th
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Student Identified Badge */}
              <div className={styles.candidate}>
                <div>
                  <span className={styles.label}>Candidate</span>
                  <p className={styles.candidateName}>
                    {student?.name || 'Guest learner — no sign-in needed'}
                  </p>
                  {!student && (
                    <p className={styles.meta}>
                      Progress and results stay on this device for 48 hours and upload automatically when you sign in.
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setPhase('auth')}
                  className={`${styles.quiet} ${styles.small}`}
                >
                  {student ? 'Change candidate' : 'Sign in (optional)'}
                </button>
              </div>

              {/* Timer Preference Option */}
              <div className={styles.block}>
                <span className={styles.label}>Timer &amp; mode</span>

                <div className={`mobile-stack-grid ${styles.modeGrid}`}>
                  <button
                    type="button"
                    aria-pressed={isTimed}
                    onClick={() => setIsTimed(true)}
                    className={`${styles.mode}${isTimed ? ` ${styles.modeOn}` : ''}`}
                  >
                    <span className={styles.modeName}>
                      <Clock aria-hidden="true" size={16} />
                      <span>Timed examination</span>
                    </span>
                    <p className={styles.modeNote}>
                      Official countdown, and your score counts on the leaderboard.
                    </p>
                  </button>

                  <button
                    type="button"
                    aria-pressed={!isTimed}
                    disabled={!canConfigure}
                    onClick={() => setIsTimed(false)}
                    className={`${styles.mode}${!isTimed ? ` ${styles.modeOn}` : ''}`}
                  >
                    <span className={styles.modeName}>
                      <Sparkles aria-hidden="true" size={16} />
                      <span>Extended practice</span>
                    </span>
                    <p className={styles.modeNote}>
                      24 hours to work through the questions at your own pace.
                    </p>
                  </button>
                </div>

                {isTimed && (
                  <div className={styles.panel}>
                    <span className={styles.label}>Exam duration</span>
                    <div className={styles.chipRow}>
                      {[15, 30, officialDuration].map(mins => (
                        <button
                          key={mins}
                          type="button"
                          aria-pressed={selectedDurationMin === mins}
                          disabled={!canConfigure}
                          onClick={() => setSelectedDurationMin(mins)}
                          className={`${styles.chip}${selectedDurationMin === mins ? ` ${styles.chipOn}` : ''}`}
                        >
                          {mins} min{mins === officialDuration ? ' · official' : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Offline Cache & Feature Readiness Notice */}
              <div className={styles.notice}>
                <div className={styles.noticeHead}>
                  <span className={styles.noticeHeadMain}>
                    <ShieldCheck aria-hidden="true" size={17} />
                    <span>Works offline, encrypted on your device</span>
                  </span>
                  {diagramCacheProgress.totalDiagrams > 0 && (
                    <span className={`${styles.badge}${diagramCacheProgress.ready ? ` ${styles.badgeReady}` : ''}`}>
                      {diagramCacheProgress.ready
                        ? `${diagramCacheProgress.totalDiagrams} diagrams cached`
                        : `Caching ${diagramCacheProgress.cachedCount}/${diagramCacheProgress.totalDiagrams}`}
                    </span>
                  )}
                </div>
                <p className={styles.noticeBody}>
                  Questions and diagrams are cached in your browser, so losing connection will not
                  end your attempt. Tap an option to see the answer, the explanation and how your
                  peers answered. Press <kbd>A</kbd>–<kbd>D</kbd> to answer, <kbd>←</kbd> and{' '}
                  <kbd>→</kbd> to move, <kbd>F</kbd> to flag.
                </p>
              </div>

              {startQuizError && (
                <div role="alert" className={styles.alert}>
                  <AlertTriangle aria-hidden="true" size={18} />
                  <span>{startQuizError}</span>
                </div>
              )}

              {/* Launch Button */}
              <div className={styles.launch}>
                <button type="button" onClick={onClose} className={styles.quiet}>
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleStartQuizClick}
                  disabled={loadingQuizQuestions}
                  className={styles.primary}
                >
                  <span>
                    {loadingQuizQuestions ? (
                      'Loading questions…'
                    ) : (
                      <>
                        Start quiz
                        <span className={styles.launchCount}>
                          {` — ${preview?.count || questions?.length || activeQuestions?.length || 40} questions`}
                        </span>
                      </>
                    )}
                  </span>
                  <ArrowRight aria-hidden="true" size={18} />
                </button>
              </div>
            </div>
          )}

          {/* Fallback if Phase is Active but No Question Loaded */}
          {phase === 'active' && !currentQ && (
            <div className={styles.state}>
              <div className={styles.stateIcon}>
                <AlertTriangle aria-hidden="true" size={28} />
              </div>
              <h3 className={styles.stateTitle}>
                {engine.error ? 'Unable to start assessment' : engine.exam ? 'No questions in this assessment' : 'Loading assessment…'}
              </h3>
              <p className={styles.stateBody}>
                {engine.error || (engine.exam ? 'This assessment has no questions. Please return to the paper.' : 'Loading your saved questions. This may take a few seconds.')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setPhase('setup');
                  setLoadingQuizQuestions(false);
                  if (!engine.error) onClose();
                }}
                className={styles.primary}
              >
                {engine.error ? 'Return to setup' : 'Close examination'}
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PHASE 3: ACTIVE QUIZ SCREEN                                               */}
          {/* ========================================================================= */}
          {phase === 'active' && currentQ && (
            <div
              id="aku-active-quiz-content"
              className={`${styles.active}${isWindowMasked ? ` ${styles.activeMasked}` : ''}`}
            >
              {/* Progress — fills as the script is answered */}
              <div className={styles.progress}>
                <div
                  className={styles.progressFill}
                  style={{
                    width: `${Math.min(100, Math.round((liveAttemptedStats.attempted / Math.max(1, activeQuestions.length)) * 100))}%`,
                  }}
                />
              </div>

              {cheatWarningVisible && (
                <div className={styles.warn}>
                  <span className={styles.warnMain}>
                    <Info aria-hidden="true" size={17} />
                    <span>
                      Window departure #{tabSwitchCount} noted ({lastSwitchDuration}s away). Please stay on the examination window.
                    </span>
                  </span>
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      e.preventDefault();
                      setCheatWarningVisible(false);
                    }}
                    className={styles.textButton}
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Quiz Header Bar */}
              <div className={`exam-header ${styles.bar}`}>
                <div>
                  <span className={styles.stamp}>
                    {displayCode}{isRetrySubsetMode ? ' · smart retry' : ''} · item {currentIndex + 1} of {activeQuestions.length}
                  </span>
                  <h2 className={styles.barTitle}>
                    <span>Question {currentQ.displayNumber}</span>
                    {currentQTelemetry && (
                      <span
                        className={`${styles.timePill}${currentQTimeSec > currentQTelemetry.peerAvgTimeSec * 1.25 ? ` ${styles.timePillSlow}` : ''}`}
                      >
                        {currentQTimeSec}s · peer {currentQTelemetry.peerAvgTimeSec}s
                      </span>
                    )}
                  </h2>
                </div>

                {/* Status Indicators: Bookmark, Timer, Fullscreen, Warnings, Grid & Finish */}
                <div className={styles.barTools}>
                  <div className={styles.toolScroller}>
                    {/* Bookmark / Flag Question Button */}
                    <button
                      type="button"
                      onClick={() => toggleBookmark(currentQ.displayNumber)}
                      aria-pressed={bookmarkedQuestions.includes(currentQ.displayNumber)}
                      aria-label={bookmarkedQuestions.includes(currentQ.displayNumber) ? 'Remove question flag' : 'Flag this question'}
                      title="Flag this question for review (shortcut: F)"
                      className={`${styles.tool}${bookmarkedQuestions.includes(currentQ.displayNumber) ? ` ${styles.toolFlag}` : ''}`}
                    >
                      <Bookmark size={14} fill={bookmarkedQuestions.includes(currentQ.displayNumber) ? 'currentColor' : 'none'} />
                      <span className={styles.toolLabel}>{bookmarkedQuestions.includes(currentQ.displayNumber) ? 'Flagged' : 'Flag'}</span>
                    </button>

                    {canFullscreen && (
                      <button
                        type="button"
                        onClick={toggleFullscreen}
                        aria-pressed={isFullscreen}
                        aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                        className={`${styles.tool} ${styles.fullscreenTool}${isFullscreen ? ` ${styles.toolOn}` : ''}`}
                      >
                        {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
                        <span className={styles.toolLabel}>{isFullscreen ? 'Exit full screen' : 'Full screen'}</span>
                      </button>
                    )}

                    {isTimed && (
                      <div
                        role="timer"
                        aria-label="Time remaining"
                        className={`${styles.clock}${timeLeftSeconds < 300 ? ` ${styles.clockLow}` : ''}`}
                      >
                        <Clock aria-hidden="true" size={15} />
                        <span>{formatTime(timeLeftSeconds)}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setShowSwitchAuditModal(true);
                      }}
                      aria-label={`${tabSwitchCount} window departure events`}
                      className={`${styles.tool}${tabSwitchCount > 0 || screenshotAttemptCount > 0 ? ` ${styles.toolAlert}` : ''}`}
                    >
                      <Eye aria-hidden="true" size={14} />
                      <span><span className={styles.toolCount}>{tabSwitchCount}</span><span className={styles.toolLabel}> events</span></span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowQuestionGrid(!showQuestionGrid)}
                      aria-expanded={showQuestionGrid}
                      aria-label={`Question sheet, ${Object.keys(userSelections).length} of ${activeQuestions.length} answered`}
                      className={styles.tool}
                    >
                      <span className={styles.toolLabel}>Sheet </span>{Object.keys(userSelections).length}/{activeQuestions.length}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowFinishConfirmModal(true)}
                    disabled={submitting}
                    className={`${styles.primary} ${styles.small}`}
                  >
                    {submitting ? 'Submitting…' : 'Finish'}
                  </button>
                </div>
              </div>

              {/* Quick Question Jump Drawer (Color-Coded: Correct=Green, Wrong=Red, Flagged=Amber, Unvisited=Gray) */}
              {showQuestionGrid && (
                <div ref={paletteRef} className={`no-scrollbar exam-question-grid ${styles.palette}`}>
                  <div className={styles.paletteKey}>
                    <span className={styles.paletteKeyItem}>
                      <span aria-hidden="true" className={`${styles.keyDot} ${styles.keyDotRight}`} /> Correct
                    </span>
                    <span className={styles.paletteKeyItem}>
                      <span aria-hidden="true" className={`${styles.keyDot} ${styles.keyDotWrong}`} /> Incorrect
                    </span>
                    <span className={styles.paletteKeyItem}>
                      <span aria-hidden="true" className={`${styles.keyDot} ${styles.keyDotFlag}`} /> Flagged ({bookmarkedQuestions.length})
                    </span>
                    <span className={styles.paletteKeyItem}>
                      <span aria-hidden="true" className={styles.keyDot} /> Unanswered ({liveAttemptedStats.unattempted})
                    </span>
                  </div>
                  <div className={styles.paletteGrid}>
                    {[...activeQuestions]
                      .sort((a, b) => a.displayNumber - b.displayNumber)
                      .map(q => {
                        const idx = activeQuestions.findIndex(item => item.id === q.id);
                        const sel = userSelections[q.displayNumber.toString()];
                        const answered = Boolean(sel);
                        const isRight = answered && q.correctOption.split(',').includes(sel);
                        const isFlagged = bookmarkedQuestions.includes(q.displayNumber);
                        const isCurrent = idx === currentIndex;

                        let tone = '';
                        if (isFlagged && !answered) tone = ` ${styles.slotFlag}`;
                        else if (answered) tone = isRight ? ` ${styles.slotRight}` : ` ${styles.slotWrong}`;

                        return (
                          <button
                            key={q.id}
                            type="button"
                            aria-label={`Question ${q.displayNumber} of ${activeQuestions.length}`}
                            aria-current={isCurrent ? 'true' : undefined}
                            onClick={() => {
                              if (idx < 0) return;
                              setCurrentIndex(idx);
                              setShowQuestionGrid(false);
                            }}
                            className={`${styles.slot}${tone}${isCurrent ? ` ${styles.slotCurrent}` : ''}`}
                          >
                            {q.displayNumber}
                            {isFlagged && <span aria-hidden="true" className={styles.slotStar}>★</span>}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Active Question Body with Smooth GPU Animation */}
              <div
                key={currentQ.displayNumber}
                id="aku-question-scroll-body"
                className={`aku-single-scroll aku-question-animate ${styles.body}`}
              >
               <div className={styles.bodyInner}>
                {/* Question Stem Text */}
                {listeningAudioUrl && <audio controls preload="metadata" src={listeningAudioUrl}
                  aria-label="Listening practice recording" style={{ width: '100%', marginBottom: '0.75rem' }} />}
                <div className={styles.stem}>
                  <span className={styles.stemNum}>Q{currentQ.displayNumber}.</span>
                  <StructuredContent text={currentQ.questionText} />
                </div>

                {/* Cropped Diagram / Graph / Circuit with Offline Cache & Retry Fallback */}
                {(() => {
                  if (currentQ.diagramBased === false || (currentQ as any).isDiagram === false) return null;
                  const resolvedDiagram = resolveQuestionDiagram(
                    paperCode,
                    currentQ.originalQuestionNumber || currentQ.displayNumber,
                    currentQ
                  ) ?? quizQuestionDiagram(currentQ);
                  if (!resolvedDiagram) return null;
                  const rawDiagramSrc = paperCropUrl(resolvedDiagram);
                  const cachedSrc = getCachedDiagramSrc(rawDiagramSrc) ?? rawDiagramSrc;
                  const failKey = `${currentQ.displayNumber}:${rawDiagramSrc}`;
                  const hasFailed = Boolean(diagramLoadFailed[failKey]);

                  if (hasFailed) {
                    return (
                      <div className={styles.figureFail}>
                        <WifiOff aria-hidden="true" size={26} style={{ margin: '0 auto' }} />
                        <p className={styles.figureFailTitle}>Diagram waiting for a connection</p>
                        <p className={styles.figureFailBody}>
                          You went offline before this diagram finished caching. Flag the question and
                          carry on — it loads automatically once you are back online.
                        </p>
                        <div className={styles.figureFailActions}>
                          <button
                            type="button"
                            onClick={() => {
                              void cacheSingleDiagramOffline(rawDiagramSrc, 'high').then(() => {
                                setDiagramLoadFailed(prev => ({ ...prev, [failKey]: false }));
                                setDiagramRetryTick(t => t + 1);
                              });
                            }}
                            className={`${styles.primary} ${styles.small}`}
                          >
                            <RefreshCw aria-hidden="true" size={14} /> Retry
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBookmark(currentQ.displayNumber)}
                            className={`${styles.quiet} ${styles.small}`}
                          >
                            Flag for later
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className={styles.figure}>
                      <QuestionDiagram
                        key={`${cachedSrc}-${diagramRetryTick}`}
                        src={cachedSrc}
                        alt={`Diagram for Question ${currentQ.displayNumber}`}
                        loading="eager"
                        fetchPriority="high"
                        decoding="sync"
                        onError={() => {
                          setDiagramLoadFailed(prev => ({ ...prev, [failKey]: true }));
                        }}
                      />
                    </div>
                  );
                })()}

                {/* Randomized Multiple Choice Options (A, B, C, D) + Peer Option Popularity % */}
                <div className={styles.options}>
                  {Object.entries(currentQ.options).map(([key, optText]) => {
                    const serverQuestion = engine.exam?.questions[currentIndex];
                    const optionId = serverQuestion?.options[key.charCodeAt(0) - 65]?.id;
                    const isChosen =
                      currentQ.questionType === 'MCQ_MULTIPLE'
                        ? Boolean(optionId && engine.exam?.answers[currentQ.id]?.payload.selectedOptionIds?.includes(optionId))
                        : currentSelected === key;
                    const isRightAnswer = currentCorrectKeys.includes(key);
                    const peerPct = currentQTelemetry?.optionDistribution?.[key] ?? 25;
                    const isPeerTrap = isAnswered && !isRightAnswer && peerPct >= 18;

                    let tone = '';
                    if (isAnswered) {
                      if (isRightAnswer) tone = ` ${styles.optionRight}`;
                      else if (isChosen) tone = ` ${styles.optionWrong}`;
                    } else if (isChosen) {
                      tone = ` ${styles.optionChosen}`;
                    }

                    return <QuestionOptionContent key={key} text={String(optText)} letter={key}>{label => (
                      <button
                        type="button"
                        onClick={() => handleSelectAnswer(currentQ.displayNumber, key)}
                        disabled={isAnswered}
                        className={`${styles.option}${tone}`}
                      >
                        <span aria-hidden="true" className={styles.bubble}>{key}</span>
                        <div className={styles.optionText}>
                          {label}
                        </div>

                        {/* Peer Popularity Percentage Pill on Reveal */}
                        {isAnswered && (
                          <span
                            className={`${styles.peer}${isRightAnswer ? ` ${styles.peerRight}` : isPeerTrap ? ` ${styles.peerTrap}` : ''}`}
                          >
                            {peerPct}%<span className={styles.peerLabel}> peers{isPeerTrap ? ' · trap' : ''}</span>
                          </span>
                        )}

                        {isAnswered && isRightAnswer && <CheckCircle2 aria-hidden="true" size={20} />}
                        {isAnswered && isChosen && !isRightAnswer && <XCircle aria-hidden="true" size={20} />}
                      </button>
                    )}</QuestionOptionContent>;
                  })}
                </div>

                {/* Instant Answer Feedback, Per-Question Time vs Peer Avg, & "Why Incorrect" Explanation */}
                {isAnswered && (
                  <div className={`${styles.mark}${isCurrentCorrect ? '' : ` ${styles.markWrong}`}`}>
                    <div className={styles.markHead}>
                      <span className={styles.markVerdict}>
                        {isCurrentCorrect ? <CheckCircle2 aria-hidden="true" size={20} /> : <XCircle aria-hidden="true" size={20} />}
                        <span>{isCurrentCorrect ? 'Correct' : 'Incorrect'}</span>
                      </span>

                      {/* Per-Question Time vs Peer Average Pill */}
                      {currentQTelemetry && (
                        <span className={styles.timePill}>
                          {currentQTimeSec}s · peer {currentQTelemetry.peerAvgTimeSec}s{' '}
                          {currentQTimeSec <= currentQTelemetry.peerAvgTimeSec
                            ? `(${currentQTelemetry.peerAvgTimeSec - currentQTimeSec}s faster)`
                            : `(${currentQTimeSec - currentQTelemetry.peerAvgTimeSec}s slower)`}
                        </span>
                      )}
                    </div>

                    <div className={styles.markBody}>
                      {currentCorrectKeys.map(key => <div key={key}><strong>{currentCorrectKeys.length > 1 ? 'Accepted option' : 'Correct option'} ({key})</strong> <StructuredContent text={currentQ.options[key] || ''} /></div>)}
                      <div>
                        <strong>Why this is correct:</strong> <MathText text={currentQ.explanation} />
                      </div>

                      {!isCurrentCorrect && currentSelected && (
                        <div className={styles.markWhy}>
                          <strong>Why {currentSelected} was wrong:</strong>{' '}
                          <MathText
                            text={
                              currentQ.optionFeedback?.[currentSelected] ||
                              'A reason for this choice is pending review.'
                            }
                          />
                        </div>
                      )}
                      {currentQ.optionFeedback && <McqOptionReasons reasons={currentQ.optionFeedback} accepted={currentCorrectKeys} />}
                    </div>
                  </div>
                )}
               </div>
              </div>

              {/* Bottom Stepper Controls (Previous / Next / Finish Confirmation Trigger) */}
              <div className={`exam-stepper ${styles.stepper}`}>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = Math.max(0, currentIndex - 1);
                    setCurrentIndex(nextIdx);
                    engine.updateMeta({ currentIndex: nextIdx, questionTimes, bookmarkedQuestions });
                  }}
                  disabled={currentIndex === 0}
                  className={styles.quiet}
                >
                  <ArrowLeft aria-hidden="true" size={16} />
                  <span>Previous</span>
                </button>

                {currentIndex < activeQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = Math.min(activeQuestions.length - 1, currentIndex + 1);
                      setCurrentIndex(nextIdx);
                      engine.updateMeta({ currentIndex: nextIdx, questionTimes, bookmarkedQuestions });
                    }}
                    className={styles.primary}
                  >
                    <span>Next question</span>
                    <ArrowRight aria-hidden="true" size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowFinishConfirmModal(true)}
                    disabled={submitting}
                    className={styles.primary}
                  >
                    <span>Review score</span>
                    <Check aria-hidden="true" size={16} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB-SWITCH DETAILS MODAL */}
          {showSwitchAuditModal && (
            <div className={styles.sheetOverlay}>
              <div className={styles.sheet}>
                <div className={styles.sheetHead}>
                  <h3 className={styles.sheetTitle}>
                    <ShieldCheck aria-hidden="true" size={20} />
                    Tab-switch &amp; away-time audit
                  </h3>
                  <button
                    aria-label="Close audit"
                    onClick={() => setShowSwitchAuditModal(false)}
                    className={styles.sheetClose}
                  >
                    <X size={16} />
                  </button>
                </div>
                <div style={{ padding: '0 0 1rem', fontSize: '0.88rem', color: 'var(--text-color)' }}>
                  <p style={{ margin: '0 0 0.75rem', color: 'var(--text-light)' }}>
                    Window departures: <strong>{tabSwitchCount}</strong> · Recorded away time: <strong>{totalAwayTime}s</strong>
                    {screenshotAttemptCount > 0 ? ` · Screenshot/copy alerts: ${screenshotAttemptCount}` : ''}
                  </p>
                  {tabSwitchLogs.length === 0 ? (
                    <p style={{ margin: 0, color: 'var(--text-light)' }}>
                      {tabSwitchCount > 0
                        ? 'Tab-switch events are logged on your server attempt record.'
                        : 'No tab switches or window departures recorded during this session.'}
                    </p>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: '1.1rem', maxHeight: '220px', overflowY: 'auto', display: 'grid', gap: '0.35rem' }}>
                      {tabSwitchLogs.map(log => (
                        <li key={log.index}>
                          #{log.index}: left {log.leftAt}, returned {log.returnedAt} ({log.durationSeconds}s away)
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button
                  onClick={() => setShowSwitchAuditModal(false)}
                  className={`${styles.primary} ${styles.sheetFull}`}
                >
                  Return to exam
                </button>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PHASE 4: COMPLETION SCREEN (DUAL ATTEMPTED/TOTAL SCORE, PERCENTILE,       */}
          {/* SINGLE-ROW ATTEMPT HISTORY, LEADERBOARD, & PER-QUESTION TIME REVIEW)      */}
          {/* ========================================================================= */}
          {phase === 'completed' && completionData && (
            <div className={`exam-phase-panel ${styles.results}`}>
              {/* Top Score & Percentile Banner */}
              <div className={styles.reportHead}>
                <span className={styles.stamp}>
                  {displayCode} · Attempt {completionData.attemptNumber || attemptHistory.length || 1} report
                </span>
                <h2 className={styles.reportTitle}>{paperTitle}</h2>

                {/* Dual Score Cards: Score on Attempted Questions vs Total Paper Score */}
                <div className={styles.scoreGrid}>
                  {/* Plate 1: Attempted Questions Score */}
                  <div className={`${styles.plate} ${(completionData.attemptedAccuracyPct ?? completionData.percentage ?? 0) >= 50 ? styles.plateRight : styles.plateWrong}`}>
                    <span className={styles.label}>Score on attempted</span>
                    <div className={styles.plateValue}>
                      {completionData.correctCount ?? completionData.score}/{completionData.attemptedCount ?? completionData.totalMarks}{' '}
                      <span className={styles.plateUnit}>
                        {completionData.attemptedAccuracyPct ?? completionData.percentage}% accuracy
                      </span>
                    </div>
                    <p className={styles.plateNote}>
                      {completionData.correctCount ?? completionData.score} correct ·{' '}
                      {completionData.incorrectCount ?? 0} incorrect
                    </p>
                  </div>

                  {/* Plate 2: Full Paper Total Score */}
                  <div className={styles.plate}>
                    <span className={styles.label}>Total paper · {completionData.totalMarks} marks</span>
                    <div className={styles.plateValue}>
                      {completionData.score}/{completionData.totalMarks}{' '}
                      <span className={styles.plateUnit}>{completionData.percentage}% total</span>
                    </div>
                    <p className={styles.plateNote}>
                      {completionData.unattemptedCount > 0
                        ? `${completionData.unattemptedCount} questions left unattempted`
                        : 'Every question on the paper was attempted'}
                    </p>
                  </div>

                  {/* Plate 3: Score + Speed Percentile & Pace Coaching Quadrant */}
                  {(completionData.verifiedSampleSize ?? 0) >= MIN_PERCENTILE_ATTEMPTS && completionData.percentile !== null && (
                    <div className={`${styles.plate} ${styles.plateRank}`}>
                      <span className={styles.label}>Score + speed percentile</span>
                      <div className={styles.plateValue}>
                        {completionData.percentile}
                        <span className={styles.plateUnit}>
                          th %ile{completionData.userRank ? ` · rank #${completionData.userRank}` : ''}
                        </span>
                      </div>
                      <p className={styles.plateNote}>
                        {completionData.quadrantLabel || 'Fast and accurate'} · {completionData.avgTimePerAttemptedSec || 25}s per
                        question vs peers at {completionData.peerAvgTimePerQuestionSec || 38}s
                      </p>
                    </div>
                  )}
                </div>

                <p className={styles.verdict}>{completionData.dynamicMessage}</p>
                {(() => {
                  const weakest = (completionData.chapterStats || [])
                    .filter((cs: any) => cs.accuracyPercentage < 75 && cs.topicName)
                    .sort((a: any, b: any) => a.accuracyPercentage - b.accuracyPercentage)[0];
                  if (!weakest || (completionData.incorrectCount || 0) <= 0) return null;
                  return (
                    <div style={{ marginTop: '0.75rem' }}>
                      <Link
                        href={resolveChapterPracticeHref(paperCode, weakest.topicName)}
                        onClick={onClose}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          minHeight: '44px',
                          padding: '0.5rem 1rem',
                          borderRadius: '8px',
                          background: '#0b5e4a',
                          color: '#ffffff',
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          textDecoration: 'none',
                        }}
                      >
                        <span>Practice Weakest Chapter: {weakest.topicName}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                  );
                })()}
                {engine.guest && (
                  <p className={styles.meta}>
                    Guest result — kept on this device for 48 hours. Sign in and it uploads to your account automatically.
                  </p>
                )}
              </div>

              {/* SINGLE-ROW GROUPED ATTEMPT HISTORY ON RESULTS SCREEN (Click any pill to switch attempt report) */}
              {attemptHistory.length > 0 && (
                <div className={styles.panel} style={{ marginBottom: '1.5rem' }}>
                  <div className={styles.panelHead}>
                    <span className={styles.panelTitle}>All attempts for {displayCode}</span>
                    <span className={styles.meta}>Select one to view its report</span>
                  </div>
                  <div className={`no-scrollbar ${styles.attemptRow}`}>
                    {attemptHistory.map(att => {
                      const isActiveAtt = completionData.attemptNumber === att.attemptNumber;
                      return (
                        <button
                          key={att.attemptId}
                          type="button"
                          aria-pressed={isActiveAtt}
                          onClick={() => {
                            setCompletionData((prev: any) => ({
                              ...prev,
                              score: att.score,
                              totalMarks: att.totalMarks,
                              percentage: att.overallPercentage,
                              attemptedCount: att.attemptedCount,
                              unattemptedCount: att.unattemptedCount,
                              correctCount: att.correctCount,
                              incorrectCount: att.incorrectCount,
                              attemptedAccuracyPct: att.attemptedAccuracyPct,
                              totalTimeSec: att.totalTimeSec,
                              avgTimePerAttemptedSec: att.avgTimePerAttemptedSec,
                              peerAvgTimePerQuestionSec: att.peerAvgTimePerQuestionSec,
                              percentile: att.percentile,
                              speedPercentile: att.speedPercentile,
                              quadrantLabel: att.quadrantLabel,
                              attemptNumber: att.attemptNumber,
                              isPartial: att.isPartial,
                              submittedAt: att.submittedAt,
                              reviewedQuestions: att.questions,
                              incorrectQuestions: att.questions.filter(q => q.isAttempted && !q.isCorrect),
                              dynamicMessage: `Viewing Attempt #${att.attemptNumber} (${att.correctCount}/${att.attemptedCount} Attempted • ${att.score}/${att.totalMarks} Total).`,
                            }));
                          }}
                          className={`${styles.attempt}${isActiveAtt ? ` ${styles.attemptOn}` : ''}`}
                        >
                          <span className={styles.attemptNum}>#{att.attemptNumber}</span>
                          <span className={styles.attemptScore}>
                            {att.correctCount}/{att.attemptedCount} attempted ({att.attemptedAccuracyPct}%) · {att.score}/
                            {att.totalMarks} total{(att.verifiedSampleSize ?? 0) >= MIN_PERCENTILE_ATTEMPTS ? ` · ${att.percentile}th %ile` : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Navigation Tabs: Question Review | Live Paper Leaderboard | Chapter Speed & Accuracy */}
              <div className={styles.tabs}>
                <div className={styles.tabRow}>
                  <button
                    type="button"
                    onClick={() => setActiveResultTab('review')}
                    aria-pressed={activeResultTab === 'review'}
                    className={`${styles.tab}${activeResultTab === 'review' ? ` ${styles.tabOn}` : ''}`}
                  >
                    Question review ({(completionData.reviewedQuestions || activeQuestions).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveResultTab('leaderboard')}
                    aria-pressed={activeResultTab === 'leaderboard'}
                    className={`${styles.tab}${activeResultTab === 'leaderboard' ? ` ${styles.tabOn}` : ''}`}
                  >
                    <Trophy size={15} aria-hidden="true" />
                    <span>Leaderboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveResultTab('chapters')}
                    aria-pressed={activeResultTab === 'chapters'}
                    className={`${styles.tab}${activeResultTab === 'chapters' ? ` ${styles.tabOn}` : ''}`}
                  >
                    <BarChart3 size={15} aria-hidden="true" />
                    <span>Chapter breakdown</span>
                  </button>
                </div>

                {/* Smart Action: Retry Only Incorrect & Unattempted Questions */}
                {((completionData.incorrectCount || 0) + (completionData.unattemptedCount || 0)) > 0 && (
                  <button
                    type="button"
                    onClick={() => handleStartRetryIncorrectAndUnattempted(completionData.reviewedQuestions)}
                    className={styles.retry}
                  >
                    <Zap size={15} aria-hidden="true" />
                    <span>
                      Retry the {(completionData.incorrectCount || 0) + (completionData.unattemptedCount || 0)} you missed
                    </span>
                  </button>
                )}
              </div>

              {/* TAB 2: LIVE PAPER LEADERBOARD (1st Attempt Official vs All-Time Best) */}
              {activeResultTab === 'leaderboard' && (
                <div className={styles.board}>
                  <div className={styles.boardHead}>
                    <div>
                      <h3 className={styles.boardTitle}>{displayCode} leaderboard</h3>
                      <p className={styles.boardNote}>
                        Ranked by total marks, with faster completion time breaking ties ·{' '}
                        {paperAnalytics?.totalParticipants ?? 0}{' '}
                        {paperAnalytics?.totalParticipants === 1 ? 'candidate' : 'candidates'}
                      </p>
                    </div>

                    <div className={styles.tabRow}>
                      <button
                        type="button"
                        onClick={() => setLeaderboardTab('first')}
                        aria-pressed={leaderboardTab === 'first'}
                        className={`${styles.filter}${leaderboardTab === 'first' ? ` ${styles.filterOn}` : ''}`}
                      >
                        First attempt
                      </button>
                      <button
                        type="button"
                        onClick={() => setLeaderboardTab('best')}
                        aria-pressed={leaderboardTab === 'best'}
                        className={`${styles.filter}${leaderboardTab === 'best' ? ` ${styles.filterOn}` : ''}`}
                      >
                        All-time best
                      </button>
                    </div>
                  </div>

                  <div className={styles.scroller}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Candidate</th>
                          <th>Total score</th>
                          <th>Attempted acc.</th>
                          <th>Time spent</th>
                          <th>Avg / Q</th>
                          <th>Percentile</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(leaderboardTab === 'first'
                          ? paperAnalytics?.firstAttemptLeaderboard || []
                          : paperAnalytics?.bestScoreLeaderboard || []
                        ).length === 0 && (
                          <tr>
                            <td colSpan={7} className={styles.tableEmpty}>
                              No submitted attempts yet — finish this paper to appear on the leaderboard.
                            </td>
                          </tr>
                        )}
                        {(leaderboardTab === 'first'
                          ? paperAnalytics?.firstAttemptLeaderboard || []
                          : paperAnalytics?.bestScoreLeaderboard || []
                        ).map((row: LeaderboardEntry) => {
                          const isMe = Boolean(row.isCurrentUser);
                          return (
                            <tr key={`${row.rank}-${row.studentId}`} className={isMe ? styles.rowMe : undefined}>
                              <td className={`${styles.rankCell}${row.rank <= 3 ? ` ${styles.rankTop}` : ''}`}>
                                #{row.rank}
                              </td>
                              <td>
                                {row.studentName}
                                {isMe && <span className={styles.youTag}>You</span>}
                                {row.cityOrCampus && <span className={styles.entryTopic}> · {row.cityOrCampus}</span>}
                              </td>
                              <td>
                                {row.score}/{row.totalMarks} ({row.percentage}%)
                              </td>
                              <td>{row.attemptedAccuracyPct}%</td>
                              <td>{formatDurationShort(row.totalTimeSec)}</td>
                              <td>{row.avgTimePerQuestionSec}s</td>
                              <td>{row.percentile}th %ile</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: CHAPTER-WISE SPEED & ACCURACY ANALYTICS */}
              {activeResultTab === 'chapters' && (
                <div className={styles.board}>
                  <div className={styles.boardHead}>
                    <h3 className={styles.boardTitle}>Chapter speed and accuracy</h3>
                  </div>
                  <div className={styles.stack}>
                    {(completionData.chapterStats || []).map((cs: any, idx: number) => {
                      const needsPractice = cs.accuracyPercentage < 75;
                      const drillHref = resolveChapterPracticeHref(paperCode, cs.topicName || '');
                      return (
                        <div key={idx} className={styles.chapterRow}>
                          <div>
                            <div className={styles.chapterName}>{cs.topicName}</div>
                            <p className={styles.chapterStat}>
                              {cs.correctQuestions}/{cs.totalQuestions} correct · {cs.accuracyPercentage}% total ·{' '}
                              {cs.attemptedAccuracyPercentage}% on attempted · {cs.avgTimeSec}s per question
                            </p>
                          </div>
                          {needsPractice ? (
                            <Link
                              href={drillHref}
                              onClick={onClose}
                              className={styles.verdictTag}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                minHeight: '36px',
                                textDecoration: 'none',
                              }}
                            >
                              <span>Needs practice · Practice →</span>
                            </Link>
                          ) : (
                            <span className={`${styles.verdictTag} ${styles.verdictTagStrong}`}>
                              Strong
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 1: COMPREHENSIVE QUESTION-BY-QUESTION & TIME REVIEW */}
              {activeResultTab === 'review' && (
                <div style={{ marginBottom: '2rem' }}>
                  <div className={styles.reviewHead}>
                    <h3 className={styles.reviewTitle}>Question by question</h3>

                    <div className={styles.filterRow}>
                      {[
                        { key: 'all', label: `All (${(completionData.reviewedQuestions || activeQuestions).length})` },
                        { key: 'attempted', label: `Attempted (${completionData.attemptedCount ?? 0})` },
                        { key: 'incorrect', label: `Incorrect (${completionData.incorrectCount ?? 0})` },
                        { key: 'unattempted', label: `Unattempted (${completionData.unattemptedCount ?? 0})` },
                      ].map(tab => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setReviewFilter(tab.key as any)}
                          aria-pressed={reviewFilter === tab.key}
                          className={`${styles.filter}${reviewFilter === tab.key ? ` ${styles.filterOn}` : ''}`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.stack}>
                    {(completionData.reviewedQuestions || activeQuestions)
                      .filter((item: any) => {
                        if (reviewFilter === 'attempted') return item.isAttempted !== false;
                        if (reviewFilter === 'incorrect') return item.isAttempted !== false && !item.isCorrect;
                        if (reviewFilter === 'unattempted') return item.isAttempted === false;
                        return true;
                      })
                      .map((item: any, i: number) => {
                        const qNum = item.displayNumber || item.questionNumber || i + 1;
                        const isRight = Boolean(item.isCorrect ?? item.serverScore === item.serverMarks);
                        const isAtt = item.isAttempted !== false;

                        return (
                          <div
                            key={i}
                            className={`${styles.entry}${isRight ? ` ${styles.entryRight}` : isAtt ? ` ${styles.entryWrong}` : ''}`}
                          >
                            <div className={styles.entryHead}>
                              <div className={styles.entryIdent}>
                                <span className={styles.entryNum}>Question {qNum}</span>
                                <span
                                  className={`${styles.tag}${isRight ? ` ${styles.tagRight}` : isAtt ? ` ${styles.tagWrong}` : ''}`}
                                >
                                  {isRight ? 'Correct' : isAtt ? 'Incorrect' : 'Unattempted'}
                                </span>
                                {item.timeTag === 'RUSHED_ERROR' && (
                                  <span className={`${styles.tag} ${styles.tagFlag}`}>
                                    Rushed · {item.timeSpentSec}s
                                  </span>
                                )}
                                {item.timeTag === 'CONCEPT_GAP' && (
                                  <span className={`${styles.tag} ${styles.tagWrong}`}>
                                    Concept gap · {item.timeSpentSec}s
                                  </span>
                                )}
                                {item.topicName && <span className={styles.entryTopic}>{item.topicName}</span>}
                              </div>

                              {/* Per-Question Time vs Community Average Badge */}
                              <span className={styles.entryTime}>
                                You {item.timeSpentSec ?? 0}s · peers {item.peerAvgTimeSec ?? 38}s
                              </span>
                            </div>

                            <div className={styles.entryStem}>
                              <StructuredContent text={item.questionText} />
                            </div>

                            <div className={styles.answerPair}>
                              <div
                                className={`${styles.answer}${isRight ? ` ${styles.answerRight}` : isAtt ? ` ${styles.answerWrong}` : ''}`}
                              >
                                <span className={styles.label}>Your answer</span>
                                <StructuredContent text={item.selectedText || item.selectedOption || 'Not answered'} />
                              </div>
                              <div className={`${styles.answer} ${styles.answerRight}`}>
                                <span className={styles.label}>Correct answer</span>
                                <MathText text={item.correctOption} />
                              </div>
                            </div>

                            <div className={styles.why}>
                              <div className={styles.whyHead}>Why this is the answer</div>
                              <MathText text={item.explanation} />
                              {item.optionFeedback && <McqOptionReasons reasons={item.optionFeedback} accepted={item.acceptedOptions} />}

                              {!isRight && item.whyIncorrect && (
                                <div className={styles.whyWrong}>
                                  Where your choice went wrong: <MathText text={item.whyIncorrect} />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Bottom Actions */}
              <div className={styles.resultActions}>
                <button
                  type="button"
                  onClick={() => {
                    setPhase('setup');
                    setUserSelections({});
                    setQuestionTimes({});
                    setBookmarkedQuestions([]);
                    setTabSwitchLogs([]);
                  }}
                  className={styles.primary}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Start another attempt</span>
                </button>

                <button type="button" onClick={onClose} className={styles.quiet}>
                  Close and return to the paper
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
