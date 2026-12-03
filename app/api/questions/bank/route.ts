import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireUser } from '@/lib/security';
import { z } from 'zod';
import { apiError } from '@/lib/api';
import { paperAnswer, paperChoices } from '@/lib/paperPresentation';
import { getFallbackPaper } from '@/lib/paperDataService';
import { sscComputerScienceMcqReview } from '@/lib/sscComputerScienceMcqReview';
import { uniqueQuestions } from '@/lib/uniqueQuestions';
import { questionSchema } from '@/lib/validations/assessment';
import { smartMatch, smartScore } from '@/lib/smartSearch';
import ssc1ModelMcqs from '@/data/physics/ssc1_model_mcqs.json';
import ssc2ModelMcqs from '@/data/physics/ssc2_model_mcqs.json';
import ssc1Past2025Mcqs from '@/data/physics/ssc1_2025_past_mcqs.json';
import ssc1Past2024Mcqs from '@/data/physics/ssc1_2024_past_mcqs.json';
import ssc2Past2025Mcqs from '@/data/physics/ssc2_2025_past_mcqs.json';
import cs1ModelMcqs from '@/data/computer-science/ssc1_model_mcqs.json';
import cs1Past2026Mcqs from '@/data/computer-science/ssc1_2026_past_mcqs.json';
import cs1Past2025Mcqs from '@/data/computer-science/ssc1_2025_past_mcqs.json';
import cs1Past2024Mcqs from '@/data/computer-science/ssc1_2024_past_mcqs.json';
import cs1Past2023Mcqs from '@/data/computer-science/ssc1_2023_past_mcqs.json';
import cs1Past2022Mcqs from '@/data/computer-science/ssc1_2022_past_mcqs.json';
import cs1Past2019Mcqs from '@/data/computer-science/ssc1_2019_past_mcqs.json';
import cs1Past2017Mcqs from '@/data/computer-science/ssc1_2017_past_mcqs.json';
import cs2ModelMcqs from '@/data/computer-science/ssc2_model_mcqs.json';
import cs2Past2025Mcqs from '@/data/computer-science/ssc2_2025_past_mcqs.json';
import cs2Past2024Mcqs from '@/data/computer-science/ssc2_2024_past_mcqs.json';
import cs2Past2023Mcqs from '@/data/computer-science/ssc2_2023_past_mcqs.json';
import cs2Past2022Mcqs from '@/data/computer-science/ssc2_2022_past_mcqs.json';
import cs2Past2019Mcqs from '@/data/computer-science/ssc2_2019_past_mcqs.json';
import cs2Past2017Mcqs from '@/data/computer-science/ssc2_2017_past_mcqs.json';
import chem1ModelMcqs from '@/data/chemistry/ssc1_model_mcqs.json';
import chem1Past2025Mcqs from '@/data/chemistry/ssc1_2025_past_mcqs.json';
import chem1Past2024Mcqs from '@/data/chemistry/ssc1_2024_past_mcqs.json';
import chem1Past2023Mcqs from '@/data/chemistry/ssc1_2023_past_mcqs.json';
import chem1Past2022Mcqs from '@/data/chemistry/ssc1_2022_past_mcqs.json';
import chem1Past2021Mcqs from '@/data/chemistry/ssc1_2021_past_mcqs.json';
import chem1Past2019Mcqs from '@/data/chemistry/ssc1_2019_past_mcqs.json';
import chem1Past2018Mcqs from '@/data/chemistry/ssc1_2018_past_mcqs.json';
import chem1Past2017Mcqs from '@/data/chemistry/ssc1_2017_past_mcqs.json';
import chem2ModelMcqs from '@/data/chemistry/ssc2_model_mcqs.json';
import chem2Past2025Mcqs from '@/data/chemistry/ssc2_2025_past_mcqs.json';
import mth1ModelMcqs from '@/data/mathematics/ssc1_model_mcqs.json';

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req, ['TEACHER', 'ADMIN']);
    const { searchParams } = new URL(req.url);
    const query = (searchParams.get('q') || searchParams.get('search') || '').trim();
    const subject = searchParams.get('subject') || '';
    const classParam = searchParams.get('class') || searchParams.get('classLevel') || '';
    const difficulty = (searchParams.get('difficulty') || '').toUpperCase();
    const limit = z.coerce.number().int().min(1).max(100).parse(searchParams.get('limit') || '100');

    const page = z.coerce.number().int().min(1).max(10000).parse(searchParams.get('page') || '1');
    let hasMore = false;
    let formatted: any[] = [];
    const parsedClassLevel = /^(9|10|11|12|IX|X|XI|XII)$/.test(classParam)
      ? ({ '9': 9, IX: 9, '10': 10, X: 10, '11': 11, XI: 11, '12': 12, XII: 12 } as Record<string, number>)[classParam]
      : undefined;

    // Attempt DB query first (fetch broader candidate pool when query uses typos/synonyms)
    try {
      const where: any = {};
      where.pastPaper = {
        ...(subject && subject !== 'ALL' ? { subject: { name: { equals: subject, mode: 'insensitive' } } } : {}),
        ...(parsedClassLevel ? { academicClass: { level: parsedClassLevel } } : {})
      };
      const board = searchParams.get('boardId');
      if (board && board !== 'ALL') {
        where.pastPaper.academicClass = { ...where.pastPaper.academicClass, programme: { board: { shortCode: board } } };
      }
      if (difficulty && difficulty !== 'ALL') {
        where.difficulty = {
          in: [difficulty, ({ EASY: 'K', MEDIUM: 'U', HARD: 'A' } as Record<string, string>)[difficulty] || difficulty],
          mode: 'insensitive'
        };
      }

      const [pastQuestions, customBankItems] = await Promise.all([
        prisma.pastPaperQuestion.findMany({
          where,
          take: query ? 200 : limit + 1,
          skip: query ? 0 : (page - 1) * limit,
          include: {
            pastPaper: {
              select: { paperCode: true, examYear: true, title: true, sourceDocumentId: true }
            },
            cognitiveLevels: {
              include: { cognitiveLevel: true }
            }
          }
        }),
        page === 1
          ? prisma.questionBankItem.findMany({
              where: {
                ...(user.role === 'ADMIN' ? {} : { creatorId: user.id }),
                ...(difficulty && difficulty !== 'ALL' ? { difficulty: { equals: difficulty, mode: 'insensitive' } } : {}),
              },
              orderBy: { createdAt: 'desc' },
              take: 50,
            })
          : Promise.resolve([]),
      ]);

      const customMapped = customBankItems.flatMap(item => {
        const content = (item.content && typeof item.content === 'object' ? item.content : {}) as Record<string, any>;
        if (subject && subject !== 'ALL' && content.subject && String(content.subject).toLowerCase() !== subject.toLowerCase()) {
          return [];
        }
        if (parsedClassLevel && content.classLevel && Number(content.classLevel) !== parsedClassLevel) {
          return [];
        }
        if (board && board !== 'ALL' && content.boardId && String(content.boardId).toUpperCase() !== board.toUpperCase()) {
          return [];
        }
        const opts = Array.isArray(content.options)
          ? content.options.map((opt: any, idx: number) => ({
              id: String(opt.id || `opt-${idx}`),
              text: String(opt.text || opt.label || ''),
              isCorrect: Boolean(opt.isCorrect),
            }))
          : [];
        return [{
          id: item.id,
          questionType: item.questionType,
          stemText: item.stemText,
          diagramUrl: typeof content.diagramUrl === 'string' ? content.diagramUrl : undefined,
          diagramBased: Boolean(content.diagramUrl),
          difficulty: item.difficulty,
          marks: item.marks,
          cognitiveLevel: item.cognitiveLevel,
          options: opts,
          rubric: typeof content.rubric === 'string' ? content.rubric : undefined,
          correctAnswerText: typeof content.correctAnswerText === 'string' ? content.correctAnswerText : undefined,
          explanation: typeof content.explanation === 'string' ? content.explanation : '',
          slo: typeof content.slo === 'string' ? content.slo : undefined,
          sourcePaper: typeof content.pastPaperRef === 'string' ? content.pastPaperRef : 'Teacher Question Bank',
          provenance: 'QUESTION_BANK',
        }];
      });

      if ((pastQuestions && pastQuestions.length > 0) || customMapped.length > 0) {
        let mapped = [
          ...customMapped,
          ...pastQuestions.filter(q => q.questionType !== 'MULTIPLE_CHOICE' || (
            !sscComputerScienceMcqReview(q.pastPaper?.paperCode || '', q.questionNumber)
            && !!paperAnswer((q.sourceRegion as Record<string, unknown>) || {}, paperChoices((q.sourceRegion as Record<string, unknown>)?.choices))
          )).map(q => {
            const cog = q.cognitiveLevels?.[0]?.cognitiveLevel?.level || q.difficulty || 'Understanding';
            const code = q.pastPaper?.paperCode || '';
            const bundled = !q.pastPaper?.sourceDocumentId && /^CS-(IX|X)(-\d{4})?-P1$/.test(code)
              ? getFallbackPaper(code)?.questions.find(question => question.questionNumber === String(q.questionNumber))
              : undefined;
            const sr: Record<string, any> = { ...(q.sourceRegion as Record<string, any>), ...bundled?.sourceRegion };

            let opts: { id: string; text: string; isCorrect: boolean }[] = [];
            if (sr.choices && typeof sr.choices === 'object') {
              const correctKey = (sr.correct_answer || '').trim().toUpperCase();
              opts = Object.entries(sr.choices).map(([key, val]) => ({
                id: `opt-${key}`,
                text: String(val),
                isCorrect: key.toUpperCase() === correctKey
              }));
            } else if (Array.isArray((q as any).options)) {
              opts = ((q as any).options as any[]).map((opt: any, idx: number) => ({
                id: `opt-${idx}`,
                text: typeof opt === 'string' ? opt : opt.text || opt.label || '',
                isCorrect: opt.isCorrect || false
              }));
            }

            return {
              id: q.id,
              questionType: ({ MULTIPLE_CHOICE: 'MCQ_SINGLE', CONSTRUCTED_RESPONSE: 'CRQ', EXTENDED_RESPONSE: 'LONG_ANSWER' } as Record<string, string>)[q.questionType] || q.questionType || 'MCQ_SINGLE',
              stemText: bundled?.questionText ?? q.questionText,
              diagramUrl: sr.diagramUrl || sr.diagram_url || undefined,
              diagramBased: q.diagramBased || sr.diagramBased || sr.isDiagram,
              questionNumber: q.questionNumber,
              difficulty: q.difficulty || 'Medium',
              marks: q.marks || 1,
              cognitiveLevel: cog,
              options: opts,
              rubric: sr.rubric ? JSON.stringify(sr.rubric) : undefined,
              correctAnswerText: sr.correct_answer_text || undefined,
              explanation: sr.explanation || '',
              slo: sr.slo || undefined,
              sourcePaper: q.pastPaper?.paperCode,
              examYear: q.pastPaper?.examYear,
              provenance: 'QUESTION_BANK'
            };
          }),
        ];

        if (query) {
          mapped = mapped
            .map(item => ({
              item,
              score: smartScore(
                `${item.stemText} ${item.explanation} ${item.sourcePaper || ''} ${item.options.map((o: any) => o.text).join(' ')}`,
                query,
                item.slo
              )
            }))
            .filter(entry => entry.score >= 0.68)
            .sort((a, b) => b.score - a.score)
            .map(entry => entry.item);
        }

        hasMore = mapped.length > limit;
        formatted = uniqueQuestions(mapped.slice(0, limit));
      }
    } catch (dbErr) {
      console.warn('Database query failed for question bank, falling back to static bundles:', dbErr);
    }

    // If DB returned 0 questions or failed, load from SSC-I & SSC-II bundles
    if (page === 1 && formatted.length === 0 && (!subject || subject === 'ALL' || ['physics', 'computer science', 'computer-science', 'chemistry', 'mathematics'].includes(subject.toLowerCase())) && (!searchParams.get('boardId') || ['ALL', 'AKU-EB'].includes(searchParams.get('boardId')!))) {
      const isClass10 = ['10', 'X'].includes(classParam);
      const isClass9 = ['9', 'IX'].includes(classParam);

      let combinedRaw: { raw: any; cls: number; source: string; year: number }[] = [];
      if (isClass10 && subject.toLowerCase().includes('chemistry')) {
        combinedRaw = [
          ...(chem2ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CHM-X-P1', year: 2027 })),
          ...(chem2Past2025Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CHM-X-2025-P1', year: 2025 })),
        ];
      } else if (isClass10 && subject.toLowerCase().includes('computer')) {
        combinedRaw = [
          ...(cs2ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CS-X-P1', year: 2027 })),
          ...(cs2Past2025Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CS-X-2025-P1', year: 2025 })),
          ...(cs2Past2024Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CS-X-2024-P1', year: 2024 })),
          ...(cs2Past2023Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CS-X-2023-P1', year: 2023 })),
          ...(cs2Past2022Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CS-X-2022-P1', year: 2022 })),
          ...(cs2Past2019Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CS-X-2019-P1', year: 2019 })),
          ...(cs2Past2017Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'CS-X-2017-P1', year: 2017 })),
        ];
      } else if (isClass10) {
        combinedRaw = [
          ...(ssc2ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'AKU-EB Class 10 Model Paper I', year: 2025 })),
          ...(ssc2Past2025Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'AKU-EB Class 10 Annual 2025 Paper I', year: 2025 })),
        ];
      } else if (isClass9 && subject.toLowerCase().includes('chemistry')) {
        combinedRaw = [
          ...(chem1ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-P1', year: 2026 })),
          ...(chem1Past2025Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-2025-P1', year: 2025 })),
          ...(chem1Past2024Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-2024-P1', year: 2024 })),
          ...(chem1Past2023Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-2023-P1', year: 2023 })),
          ...(chem1Past2022Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-2022-P1', year: 2022 })),
          ...(chem1Past2021Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-2021-P1', year: 2021 })),
          ...(chem1Past2019Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-2019-P1', year: 2019 })),
          ...(chem1Past2018Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-2018-P1', year: 2018 })),
          ...(chem1Past2017Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CHM-IX-2017-P1', year: 2017 })),
        ];
      } else if (isClass9 && subject.toLowerCase().includes('mathematics')) {
        combinedRaw = [
          ...(mth1ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'MTH-IX-P1', year: 2027 })),
        ];
      } else if (isClass9 && subject.toLowerCase().includes('computer')) {
        combinedRaw = [
          ...cs1Past2026Mcqs.map(q => ({ raw: q, cls: 9, source: 'CS-IX-2026-P1', year: 2026 })),
          ...(cs1ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CS-IX-P1', year: 2026 })),
          ...(cs1Past2025Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CS-IX-2025-P1', year: 2025 })),
          ...(cs1Past2024Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CS-IX-2024-P1', year: 2024 })),
          ...(cs1Past2023Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CS-IX-2023-P1', year: 2023 })),
          ...(cs1Past2022Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CS-IX-2022-P1', year: 2022 })),
          ...(cs1Past2019Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CS-IX-2019-P1', year: 2019 })),
          ...(cs1Past2017Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'CS-IX-2017-P1', year: 2017 })),
        ];
      } else if (isClass9) {
        combinedRaw = [
          ...(ssc1ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'AKU-EB Class 9 Model Paper I', year: 2025 })),
          ...(ssc1Past2025Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'AKU-EB Class 9 Annual 2025 Paper I', year: 2025 })),
          ...(ssc1Past2024Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'AKU-EB Class 9 Annual 2024 Paper I', year: 2024 })),
        ];
      } else {
        combinedRaw = [
          ...(ssc1ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'AKU-EB Class 9 Model Paper I', year: 2025 })),
          ...(ssc1Past2025Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'AKU-EB Class 9 Annual 2025 Paper I', year: 2025 })),
          ...(ssc1Past2024Mcqs as any[]).map((q: any) => ({ raw: q, cls: 9, source: 'AKU-EB Class 9 Annual 2024 Paper I', year: 2024 })),
          ...(ssc2ModelMcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'AKU-EB Class 10 Model Paper I', year: 2025 })),
          ...(ssc2Past2025Mcqs as any[]).map((q: any) => ({ raw: q, cls: 10, source: 'AKU-EB Class 10 Annual 2025 Paper I', year: 2025 })),
        ];
      }

      formatted = combinedRaw.flatMap(({ raw: q, cls, source, year }, idx) => {
        if (sscComputerScienceMcqReview(source, q.questionNumber)) return [];
        const rawOpts = q.options || {};
        const correctKey = (q.correctOption || '').toUpperCase().trim();
        const opts = Object.entries(rawOpts).map(([key, val]) => ({
          id: `opt-${key}`,
          text: String(val),
          isCorrect: key.toUpperCase() === correctKey
        }));

        const diff = q.cognitiveLevel === 'Application' || q.cognitiveLevel === 'A'
          ? 'Hard'
          : q.cognitiveLevel === 'Understanding' || q.cognitiveLevel === 'U'
          ? 'Medium'
          : 'Easy';

        return [{
          id: `bank-ssc${cls}-${year}-${idx}-q${q.questionNumber}`,
          questionType: 'MCQ_SINGLE',
          stemText: q.stem || '',
          diagramUrl: q.diagramUrl || undefined,
          diagramBased: q.diagramBased || q.isDiagram,
          questionNumber: q.questionNumber,
          difficulty: diff,
          marks: q.marks || 1,
          cognitiveLevel: q.cognitiveLevel || 'Understanding',
          options: opts,
          explanation: q.explanation || '',
          slo: q.current_slo || q.slo || '',
          sourcePaper: source,
          examYear: year,
          provenance: 'QUESTION_BANK'
        }];
      });

      if (query) {
        formatted = formatted
          .map(q => ({
            q,
            score: smartScore(
              `${q.stemText} ${q.explanation} ${q.sourcePaper} ${q.options.map((o: any) => o.text).join(' ')}`,
              query,
              q.slo
            )
          }))
          .filter(entry => entry.score >= 0.68)
          .sort((a, b) => b.score - a.score)
          .map(entry => entry.q);
      }

      if (difficulty && difficulty !== 'ALL') {
        formatted = formatted.filter(q => q.difficulty.toUpperCase() === difficulty);
      }

      formatted = uniqueQuestions(formatted);
      hasMore = formatted.length > limit;
      formatted = formatted.slice(0, limit);
    }

    return NextResponse.json({
      questions: formatted,
      total: formatted.length,
      page,
      hasMore
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req, ['TEACHER', 'ADMIN']);
    const body = await req.json();
    const parsed = questionSchema.parse(body);

    const record = await prisma.questionBankItem.create({
      data: {
        creatorId: user.id,
        questionType: parsed.questionType,
        stemText: parsed.stemText,
        difficulty: parsed.difficulty || 'Medium',
        marks: parsed.marks,
        cognitiveLevel: parsed.cognitiveLevel || 'Understanding',
        content: parsed as any
      }
    });

    return NextResponse.json({ question: record }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
