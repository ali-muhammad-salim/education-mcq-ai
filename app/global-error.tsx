'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error('Global error boundary caught:', error);
  }, [error]);

  const digest =
    error instanceof Error && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : null;

  return (
    <html lang="en">
      <head>
        <title>Something went wrong | Rise Learner</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '1.5rem',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          background: '#f4f7f6',
          color: '#1a3b32',
        }}
      >
        <main
          role="alert"
          style={{
            maxWidth: '580px',
            width: '100%',
            background: '#ffffff',
            border: '1px solid #dce5e1',
            borderRadius: '16px',
            padding: '2rem',
            boxShadow: '0 10px 28px rgba(11, 94, 74, 0.08)',
          }}
        >
          <p
            style={{
              margin: '0 0 0.5rem 0',
              fontSize: '0.78rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#0b5e4a',
            }}
          >
            Rise Learner
          </p>
          <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.55rem', fontWeight: 800 }}>
            We hit an unexpected error
          </h1>
          <p style={{ margin: '0 0 1.5rem 0', color: '#4f6d63', lineHeight: 1.6 }}>
            Please try again. If the problem continues, return to the home page or the
            AKU-EB archive.
          </p>
          {digest && (
            <p
              style={{
                margin: '0 0 1.25rem 0',
                fontSize: '0.8rem',
                color: '#5a7a6f',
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
                background: '#0b5e4a',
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
                border: '1px solid #dce5e1',
                color: '#1a3b32',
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
                border: '1px solid #dce5e1',
                color: '#1a3b32',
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
                border: '1px solid #dce5e1',
                color: '#1a3b32',
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
