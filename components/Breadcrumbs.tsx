'use client';

import React from 'react';
import Link from 'next/link';
import { Home, ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  active?: boolean;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  style?: React.CSSProperties;
}

export default function Breadcrumbs({ items, style }: BreadcrumbsProps) {
  const visibleItems = items.filter(
    (item) =>
      item.href !== '/' &&
      item.label.trim().toLowerCase() !== 'home' &&
      item.label.trim().toLowerCase() !== 'rise',
  );

  return (
    <nav
      aria-label="Breadcrumb"
      style={{
        background: 'transparent',
        color: 'var(--text-color)',
        borderRadius: '10px',
        padding: '0',
        marginBottom: '0.75rem',
        fontSize: '0.88rem',
        fontWeight: 500,
        boxShadow: 'none',
        ...style,
      }}
    >
      <ol
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.35rem 0.5rem',
        }}
      >
        <li style={{ display: 'inline-flex', alignItems: 'center' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              color: 'var(--text-light)',
              textDecoration: 'none',
              minHeight: '44px',
              paddingInline: '2px',
              transition: 'color 0.15s ease',
            }}
          >
            <Home size={15} aria-hidden="true" />
            <span>Home</span>
          </Link>
        </li>

        {visibleItems.map((item, idx) => {
          const isLast = idx === visibleItems.length - 1 || item.active;
          return (
            <li
              key={`${item.href ?? item.label}-${idx}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                minWidth: 0,
              }}
            >
              <ChevronRight
                size={14}
                aria-hidden="true"
                style={{ color: 'var(--text-light)', flexShrink: 0 }}
              />
              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minHeight: '44px',
                    color: item.active || isLast ? 'var(--primary-color)' : 'var(--text-color)',
                    fontWeight: 700,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  style={{
                    color: 'var(--text-light)',
                    textDecoration: 'none',
                    minHeight: '44px',
                    paddingInline: '2px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    overflowWrap: 'anywhere',
                    transition: 'color 0.15s ease',
                  }}
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
