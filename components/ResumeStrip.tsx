'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock, X } from 'lucide-react';
import styles from './ResumeStrip.module.css';

interface ActiveDraftSummary {
  key: string;
  title: string;
  answered: number;
  total: number;
  remainingLabel: string;
  href: string;
}

export default function ResumeStrip() {
  const [draft, setDraft] = useState<ActiveDraftSummary | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadDraft = async () => {
      try {
        const { listCachedExams } = await import('@/lib/exam-cache');
        const entries = await listCachedExams('exam:');
        if (cancelled || !entries.length) return;

        const now = Date.now();
        const active = entries
          .filter(({ exam }) => {
            if (!exam || exam.submitted) return false;
            if (exam.expiresAt && Date.parse(exam.expiresAt) <= now) return false;
            return Boolean(exam.quizId || exam.paperCode);
          })
          .sort((a, b) => (b.exam.startedAtMs || 0) - (a.exam.startedAtMs || 0));

        if (!active.length || cancelled) return;
        const { key, exam } = active[0];
        const answered = Object.keys(exam.answers || {}).length;
        const total = Array.isArray(exam.questions) ? exam.questions.length : 0;

        let remainingLabel = 'In progress';
        if (exam.practiceUntimed) {
          remainingLabel = 'Untimed';
        } else if (exam.deadline) {
          const msLeft = Date.parse(exam.deadline) - now;
          if (!Number.isNaN(msLeft)) {
            remainingLabel = msLeft > 0 ? `${Math.max(1, Math.ceil(msLeft / 60000))}m left` : 'Time up';
          }
        }

        const href = exam.paperCode
          ? `/past-papers/${encodeURIComponent(exam.paperCode)}?quiz=1`
          : `/quizzes/${encodeURIComponent(exam.quizId)}/take`;

        setDraft({
          key,
          title: exam.quizTitle || exam.paperCode || 'Practice Quiz',
          answered,
          total,
          remainingLabel,
          href,
        });
      } catch {
        // Ignore IndexedDB unavailability (private browsing, SSR).
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => {
        void loadDraft();
      }, { timeout: 1200 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(id);
      };
    }

    const timer = window.setTimeout(() => {
      void loadDraft();
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  if (!draft || dismissed) return null;

  return (
    <aside className={styles.strip} aria-label="Resume in-progress quiz">
      <div className={styles.info}>
        <span className={styles.kicker}>
          <Clock size={12} aria-hidden="true" />
          In-progress quiz
        </span>
        <span className={styles.title}>{draft.title}</span>
        <span className={styles.meta}>
          {draft.total > 0 ? `Q${draft.answered}/${draft.total} · ` : ''}
          {draft.remainingLabel}
        </span>
      </div>
      <div className={styles.actions}>
        <Link href={draft.href} className={styles.resumeLink}>
          <span>Resume</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <button
          type="button"
          className={styles.dismissBtn}
          aria-label="Dismiss resume strip"
          onClick={() => setDismissed(true)}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
