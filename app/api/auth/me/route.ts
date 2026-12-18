import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { apiError, privateJson } from '@/lib/api';
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    return privateJson({ user: user ? { id: user.id, email: user.email, name: user.name, role: user.role, status: user.status, avatarUrl: user.avatarUrl } : null });
  } catch (error) { return apiError(error); }
}
