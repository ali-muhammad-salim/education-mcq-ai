import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/security';
import { apiError } from '@/lib/api';
import { readAnswerReviews, decideLegacyAnswer } from '@/services/materials/legacy-answer-review';
import { contentTags, revalidateContentImmediate } from '@/lib/cache-invalidation';
export async function GET(req:NextRequest) {
  try { await requireUser(req,['ADMIN']); return NextResponse.json({items:await readAnswerReviews()},{headers:{'Cache-Control':'no-store'}}); } catch(error){return apiError(error);}
}
export async function PATCH(req:NextRequest) {
  try {
    const user=await requireUser(req,['ADMIN']);
    const result=await decideLegacyAnswer(user.id,await req.json());
    revalidateContentImmediate([
      contentTags.paper('PHY-IX-2025-P1'),
      contentTags.subject('akueb', 'IX', 'physics'),
    ]);
    return NextResponse.json(result);
  } catch(error){return apiError(error);}
}
