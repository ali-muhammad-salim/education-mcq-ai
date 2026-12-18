import Link from 'next/link';

export default function NotFound() {
  return (
    <section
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
        404 · Page Not Found
      </p>
      <h1 style={{ margin: '0 0 0.75rem 0', fontSize: '1.65rem', fontWeight: 800 }}>
        We couldn&rsquo;t find that study resource
      </h1>
      <p
        style={{
          margin: '0 0 1.5rem 0',
          color: 'var(--text-light, #5a7a6f)',
          lineHeight: 1.6,
        }}
      >
        The paper, chapter, or link you opened may have moved or is not published yet.
        Use one of the study entry points below to continue.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        <Link
          href="/akueb"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.7rem 1.35rem',
            minHeight: '44px',
            borderRadius: '10px',
            background: 'var(--primary-color, #0b5e4a)',
            color: '#ffffff',
            textDecoration: 'none',
            fontWeight: 700,
          }}
        >
          Browse AKU-EB Archive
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
          Return Home
        </Link>
      </div>
    </section>
  );
}
