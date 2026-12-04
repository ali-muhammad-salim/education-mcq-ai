'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import McqPracticeSheet from '@/components/McqPracticeSheet';
import TakeQuizModal from '@/components/TakeQuizModal';
import type { HsscQuizQuestion } from '@/lib/hsscMcqsData';

export default function SscEnglishQuiz({ title, code, questions, stems, back, audio }: {
  title: string;
  code: string;
  questions: HsscQuizQuestion[];
  stems: string[];
  back: string;
  audio?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const items = questions.map((question, index) => ({
    key: question.id,
    stem: stems[index],
    options: question.sourceRegion.choices as Record<string, string>,
    correct: String(question.sourceRegion.correct_answer),
    solution: String(question.sourceRegion.explanation ?? ''),
    optionFeedback: question.sourceRegion.option_feedback,
    meta: <span>SLO {String(question.sourceRegion.current_slo)} · Original practice</span>,
  })).filter(item => item.stem.toLowerCase().includes(query)
    || Object.values(item.options).some(option => option.toLowerCase().includes(query)));

  return <>
    <McqPracticeSheet title={title} items={items}
      onBack={() => router.push(back)} backLabel="All English skills"
      boardName="AKU-EB" certificate="SSC" paperLine="RiseLearner original practice"
      filter="all" onFilter={() => {}} showCognitiveFilters={false}
      search={search} onSearch={setSearch} onTakeQuiz={() => setOpen(true)} />
    {open && <TakeQuizModal isOpen onClose={() => setOpen(false)} paperTitle={title}
      paperCode={code} questions={questions} listeningAudioUrl={audio} />}
  </>;
}
