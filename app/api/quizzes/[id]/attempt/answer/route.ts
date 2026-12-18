import { withAssessmentCapacity } from '@/services/assessment/capacity';
import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/security';
import { apiError, privateJson } from '@/lib/api';
import { saveAnswerSchema } from '@/lib/validations/assessment';
import { saveAnswer } from '@/services/assessment/service';
export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return withAssessmentCapacity(2, async () => {
  try { const user = await requireUser(req); const { id } = await context.params;
    const input = saveAnswerSchema.parse(await req.json());
    return privateJson({ success: true, ...await saveAnswer(id, user, input) });
  } catch (error) { return apiError(error); }
  });
}
