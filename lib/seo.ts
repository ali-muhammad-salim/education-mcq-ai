import type { Metadata } from 'next';
import { configuredSiteUrl } from '@/lib/site-url';
import { SUBJECT_METADATA } from '@/lib/subjectMetadata';

const DEFAULT_SITE_URL = 'https://riselearner.com';

export function siteOrigin(): string {
  const configured = configuredSiteUrl();
  return (configured || DEFAULT_SITE_URL).replace(/\/+$/, '');
}

export function canonicalPath(path: string): string {
  const clean = path.split(/[?#]/)[0] || '/';
  const normalized = clean.startsWith('/') ? clean : `/${clean}`;
  return normalized.length > 1 ? normalized.replace(/\/+$/, '') : '/';
}

export function canonicalUrl(path: string): string {
  const pathname = canonicalPath(path);
  return pathname === '/' ? siteOrigin() : `${siteOrigin()}${pathname}`;
}

export const NOINDEX_ROBOTS: Metadata['robots'] = {
  index: false,
  follow: false,
};

export function buildPublicMetadata(options: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}): Metadata {
  const path = canonicalPath(options.path);
  const url = canonicalUrl(path);
  return {
    title: options.title,
    description: options.description,
    ...(options.keywords?.length ? { keywords: options.keywords } : {}),
    alternates: {
      canonical: path,
    },
    openGraph: {
      title: options.title,
      description: options.description,
      url,
      siteName: 'Rise Learner',
      type: 'website',
    },
  };
}

/**
 * Safely serializes JSON-LD for embedding in `<script type="application/ld+json">`.
 * Escapes `<`, `>`, and `&` so user/data strings cannot terminate the script tag.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export interface BreadcrumbNode {
  name: string;
  path?: string;
}

export function breadcrumbJsonLd(items: BreadcrumbNode[]) {
  const all: BreadcrumbNode[] = [{ name: 'Home', path: '/' }, ...items];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      ...(entry.path ? { item: canonicalUrl(entry.path) } : {}),
    })),
  };
}

export function collectionPageJsonLd(options: {
  name: string;
  description: string;
  path: string;
  educationalLevel?: string;
  about?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: options.name,
    description: options.description,
    url: canonicalUrl(options.path),
    isPartOf: {
      '@type': 'WebSite',
      name: 'Rise Learner',
      url: siteOrigin(),
    },
    ...(options.educationalLevel ? { educationalLevel: options.educationalLevel } : {}),
    ...(options.about
      ? {
          about: {
            '@type': 'Thing',
            name: options.about,
          },
        }
      : {}),
  };
}

export function courseJsonLd(options: {
  name: string;
  description: string;
  path: string;
  educationalLevel: string;
  courseCode?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: options.name,
    description: options.description,
    url: canonicalUrl(options.path),
    educationalLevel: options.educationalLevel,
    ...(options.courseCode ? { courseCode: options.courseCode } : {}),
    provider: {
      '@type': 'Organization',
      name: 'Rise Learner',
      url: siteOrigin(),
    },
  };
}

export function learningResourceJsonLd(options: {
  name: string;
  description: string;
  path: string;
  learningResourceType: string;
  educationalLevel?: string;
  identifier?: string;
  datePublished?: string;
  about?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: options.name,
    description: options.description,
    url: canonicalUrl(options.path),
    learningResourceType: options.learningResourceType,
    ...(options.educationalLevel ? { educationalLevel: options.educationalLevel } : {}),
    ...(options.identifier ? { identifier: options.identifier } : {}),
    ...(options.datePublished ? { datePublished: options.datePublished } : {}),
    ...(options.about ? { about: options.about } : {}),
    provider: {
      '@type': 'Organization',
      name: 'Rise Learner',
      url: siteOrigin(),
    },
  };
}

/**
 * Valid canonical subject slugs across AKU-EB SSC & HSSC catalogues
 * (includes both published and Coming Soon subjects, rejecting arbitrary gibberish slugs).
 */
export const KNOWN_SUBJECT_SLUGS: ReadonlySet<string> = new Set([
  ...Object.keys(SUBJECT_METADATA),
  'art-and-model-drawing',
  'banking',
  'business-mathematics',
  'business-statistics',
  'business-studies',
  'civics',
  'commercial-geography',
  'computer-studies',
  'education',
  'elements-of-home-economics',
  'environmental-studies',
  'fine-arts',
  'geography',
  'history-and-geography-of-pakistan',
  'history-of-pakistan',
  'islamic-education',
  'islamic-history',
  'islamic-studies',
  'pakistan-culture',
  'principles-of-commerce',
  'principles-of-economics',
  'psychology',
  'sindhi',
  'sociology',
  'statistics',
  'urdu-aasan',
  'urdu-literature',
]);

export function isKnownSubjectSlug(slug: string): boolean {
  return KNOWN_SUBJECT_SLUGS.has(slug);
}
