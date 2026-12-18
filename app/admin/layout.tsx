import type { Metadata } from 'next';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Platform overview | Rise Learner',
  robots: NOINDEX_ROBOTS,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
