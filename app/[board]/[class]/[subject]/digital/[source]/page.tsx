import { notFound } from 'next/navigation';
import { coreSubject } from '@/components/CoreMaterials';
import Past, { generateMetadata as pastMetadata } from '../../pastpapers/page';
import Model, { generateMetadata as modelMetadata } from '../../model-papers/page';

export const revalidate = false;
export function generateStaticParams() { return []; }

type Props = { params: Promise<{ board: string; class: string; subject: string; source: string }> };

async function paperProps(params: Props['params']) {
  const { board, class: grade, subject, source } = await params;
  const key = coreSubject(board, grade === 'IX' ? 9 : grade === 'X' ? 10 : 0, subject);
  if (!key || !source.startsWith(key + '-') || !/^[ip]I?X-(past|model)-20[0-9]{2}-[12](-ur)?$/.test(source)) notFound();
  return { params, searchParams: Promise.resolve({ source }) };
}

export async function generateMetadata({ params }: Props) {
  const props = await paperProps(params);
  return (await params).source.includes('-model-') ? modelMetadata(props) : pastMetadata(props);
}

export default async function DigitalPaper({ params }: Props) {
  const props = await paperProps(params);
  return (await params).source.includes('-model-') ? <Model {...props} /> : <Past {...props} />;
}
