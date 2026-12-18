import './globals.css';
import './mobile.css';
import './design-system.css';
import './interactions.css';
import SiteInteractions from '@/components/SiteInteractions';
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Source_Serif_4 } from 'next/font/google';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import NavProgress from '@/components/rise/NavProgress';
import ScrollToTop from '@/components/ScrollToTop';
import { configuredSiteUrl } from '@/lib/site-url';

const sourceSerif4 = Source_Serif_4({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  style: ['normal', 'italic'],
  display: 'swap',
  adjustFontFallback: true,
  variable: '--font-serif',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  adjustFontFallback: true,
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  display: 'swap',
  adjustFontFallback: true,
  variable: '--font-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL(configuredSiteUrl() ?? 'https://riselearner.com'),
  title: {
    template: '%s | Rise Learner',
    default: 'Rise Learner — Independent AKU-EB Study Portal (Classes 9–12)',
  },
  description: 'Independent AKU-EB study portal for Classes 9–12 (SSC & HSSC). Access official AKU-EB past papers, syllabi, e-marking notes, and Rise Learner worked solutions.',
  keywords: ['AKU-EB', 'Past Papers', 'Syllabus', 'SSC', 'HSSC', 'MCQs', 'Aga Khan University Examination Board', 'Rise Learner'],
  icons: {
    icon: [
      { url: '/favicon.ico' }
    ],
    apple: [
      { url: '/apple-icon.png' }
    ],
    shortcut: '/favicon.ico'
  }
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${sourceSerif4.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{__html: `(function(){try{var m=localStorage.getItem('riselearner_theme')||'system';var d=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.theme=d?'dark':'light';}catch(e){var d=matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);document.documentElement.dataset.theme=d?'dark':'light';}})();`}} />
      </head>
      <body suppressHydrationWarning>
        <SiteInteractions />
        <div className="app-layout">
          <NavProgress />
          
          {/* Global Multi-Board & Subject Navigation */}
          <a href="#main-content" className="skip-link">Skip to content</a>
          <Navbar />

          <main id="main-content" className="main-content">
            {children}
          </main>

          {/* Global Educational Footer with Crawlable Hub Links & Non-Affiliation Notice */}
          <footer style={{borderTop:'1px solid var(--border-color)',padding:'1.25rem 1rem',color:'var(--text-light)',fontSize:'.85rem'}}>
            <div style={{maxWidth:'960px',margin:'auto',display:'flex',flexDirection:'column',gap:'0.65rem'}}>
              <div style={{display:'flex',flexWrap:'wrap',gap:'0.9rem',alignItems:'center'}}>
                <span>© {new Date().getFullYear()} Rise Learner</span>
                <Link href="/akueb">AKU-EB Hub</Link>
                <Link href="/akueb/IX">Class IX</Link>
                <Link href="/akueb/X">Class X</Link>
                <Link href="/akueb/XI">Class XI</Link>
                <Link href="/akueb/XII">Class XII</Link>
                <Link href="/past-papers">Past Papers</Link>
                <Link href="/resources">Downloads</Link>
                <Link href="/privacy">Privacy</Link>
                <Link href="/terms">Terms</Link>
                <a href="mailto:support@riselearner.com">Support</a>
              </div>
              <p style={{margin:0,fontSize:'.78rem',lineHeight:1.5,color:'var(--text-light)'}}>
                Rise Learner is an independent study platform and is not affiliated with or endorsed by AKU-EB. Official AKU-EB documents are clearly labeled and linked to their original PDFs.
              </p>
            </div>
          </footer>

        </div>
        <ScrollToTop />
      </body>
    </html>
  );
}
