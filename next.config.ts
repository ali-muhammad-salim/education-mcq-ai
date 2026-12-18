import type { NextConfig } from 'next';
import { physicsUnit17Resource } from './lib/physicsUnit17Resources';
const config: NextConfig = {
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 80],
    imageSizes: [160, 256, 360, 480],
    minimumCacheTTL: 2678400,
  },
  async headers() {
    return [
      {
        source: '/extracted_diagrams/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/materials/:path*.:ext(pdf|webp|png|jpg|jpeg|svg|gif)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/pdfjs/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/paper-crops/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
        ],
      },
      {
        source: '/',
        headers: [
          { key: 'CDN-Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400' },
        ],
      },
      {
        source: '/akueb',
        headers: [
          { key: 'CDN-Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400' },
        ],
      },
      {
        source: '/akueb/:path*',
        headers: [
          { key: 'CDN-Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400' },
        ],
      },
      {
        source: '/past-papers/:path*',
        headers: [
          { key: 'CDN-Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/akueb/:grade(IX|X)/mathematics-science-group/:path*',
        destination: '/akueb/:grade/mathematics/:path*',
        permanent: true,
      },
      {
        source: `${physicsUnit17Resource.chapterHref}/mcqs/chapter-wise/${physicsUnit17Resource.unit}`,
        destination: physicsUnit17Resource.mcqsHref,
        permanent: true,
      },
      { source: '/uploads/past_paper_auto_1791881747833_Physics-IX-Paper-I-2025.pdf', destination: '/materials/ssc/physics/ssc-1/physics-ix-2025-paper-i.pdf', permanent: true },
      { source: '/uploads/past_paper_Class_IX_1791885389646_Physics-IX-Paper-II-2025.pdf', destination: '/materials/ssc/physics/ssc-1/physics-ix-2025-paper-ii.pdf', permanent: true },
      { source: '/classes/ssc-i', destination: '/akueb/IX', permanent: true },
      { source: '/classes/ssc-ii', destination: '/akueb/X', permanent: true },
      { source: '/classes/ssc-i/physics', destination: '/akueb/IX/physics', permanent: true },
      { source: '/classes/ssc-ii/physics', destination: '/akueb/X/physics', permanent: true },
      { source: '/curriculum', destination: '/syllabus', permanent: true },
      { source: '/pdfs/E-marking-Notes-Physics-X-2025.pdf', destination: '/materials/ssc/physics/ssc-2/physics-x-2025-emarking.pdf', permanent: true },
      { source: '/pdfs/Physics-X-Keys-2025.pdf', destination: '/materials/ssc/physics/ssc-2/physics-x-2025-key.pdf', permanent: true },
      { source: '/pdfs/Physics-X-Paper-I-2025.pdf', destination: '/materials/ssc/physics/ssc-2/physics-x-2025-paper-i.pdf', permanent: true },
      { source: '/pdfs/Physics-X-Paper-II-2025.pdf', destination: '/materials/ssc/physics/ssc-2/physics-x-2025-paper-ii.pdf', permanent: true },
      { source: '/materials/ssc/physics/ssc-2/physics-ssc-full-syllabus-2025.pdf', destination: '/materials/ssc/physics/ssc-1/physics-ssc-full-syllabus-2025.pdf', permanent: true },
      { source: '/materials/ssc/computer-science/ssc-2/computer-science-ssc-full-syllabus-2025.pdf', destination: '/materials/ssc/computer-science/ssc-1/computer-science-ssc-full-syllabus-2025.pdf', permanent: true },
      { source: '/materials/ssc/chemistry/ssc-2/chemistry-ssc-full-syllabus-2025.pdf', destination: '/materials/ssc/chemistry/ssc-1/chemistry-ssc-full-syllabus-2025.pdf', permanent: true },
      { source: '/materials/ssc/mathematics/ssc-2/mathematics-science-group-ssc-syllabus-2025.pdf', destination: '/materials/ssc/mathematics/ssc-1/mathematics-science-group-ssc-syllabus-2025.pdf', permanent: true },
      { source: '/materials/ssc/physics/ssc-2/resources-guide-2025-ssc-physics-full.pdf', destination: '/materials/ssc/physics/ssc-1/resources-guide-2025-ssc-physics-full.pdf', permanent: true },
      { source: '/materials/ssc/chemistry/ssc-2/resource-guide-2025-ssc-chemistry.pdf', destination: '/materials/ssc/chemistry/ssc-1/resource-guide-2025-ssc-chemistry.pdf', permanent: true },
    ];
  },
  outputFileTracingExcludes: { '*': ['./frontend/**/*', './student-web/**/*', './.venv/**/*', './checkpoints/**/*', './.git/**/*', './.next-hardening/**/*'] },
};
export default config;
