import PastPaperDetailPage from '../page';
export { generateMetadata } from '../page';

export const revalidate = false;
export function generateStaticParams() { return []; }

export default function DigitalPaper({ params }: { params: Promise<{ id: string }> }) {
  return <PastPaperDetailPage params={params} />;
}
