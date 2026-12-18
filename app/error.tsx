'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error('Route error boundary caught:', error);
  }, [error]);

  const digest =
    error instanceof Error && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : null;

  return (
    <section
      role="alert"
      style={{
        maxWidth: '640px',
        margin: '3.5rem auto',
        padding: '2.25rem 1.75rem',
        background: 'var(--card-bg, #ffffff)',
        border: '1px solid var(--border-color, #dce5e1)',
        borderRadius: '16px',
        color: 'var(--text-color, #1a3b32)',
        boxShadow: '0 8px 24px rgba(11, 94, 74, 0.08)',
      }}
    >
      <p
        style={{
          margin: '0 0 0.5rem 0',
          fontSize: '0.78rem',
          fontWeight: 800,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: 'var(--primary-color, #0b5e4a)',
        }}
      >
        Rise Learner
      </p>
      <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.6rem', fontWeight: 800 }}>
        Something went wrong while loading this page
      </h1>
      <p
        style={{
          margin: '0 0 1.5rem 0',
          color: 'var(--text-light, #5a7a6f)',
          lineHeight: 1.6,
        }}
      >
        A temporary server or data error interrupted this view. You can retry loading
        this section or return to the study archives below.
      </p>
      {digest && (
        <p
          style={{
            margin: '0 0 1.25rem 0',
            fontSize: '0.8rem',
            color: 'var(--text-light, #5a7a6f)',
            fontFamily: 'monospace',
          }}
        >
          Reference: {digest}
        </p>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            background: 'var(--primary-color, #0b5e4a)',
            color: '#ffffff',
            border: 'none',
            borderRadius: '10px',
            padding: '0.7rem 1.35rem',
            minHeight: '44px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Try again
        </button>
        <Link
          href="/akueb"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.7rem 1.25rem',
            minHeight: '44px',
            borderRadius: '10px',
            border: '1px solid var(--border-color, #dce5e1)',
            color: 'var(--text-color, #1a3b32)',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          AKU-EB Archive
        </Link>
        <Link
          href="/past-papers"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.7rem 1.25rem',
            minHeight: '44px',
            borderRadius: '10px',
            border: '1px solid var(--border-color, #dce5e1)',
            color: 'var(--text-color, #1a3b32)',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          Past Papers
        </Link>
        <Link
          href="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.7rem 1.25rem',
            minHeight: '44px',
            borderRadius: '10px',
            border: '1px solid var(--border-color, #dce5e1)',
            color: 'var(--text-color, #1a3b32)',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          Home
        </Link>
      </div>
    </section>
  );
}
