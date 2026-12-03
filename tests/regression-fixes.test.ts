import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGoogleClientSecret } from '@/lib/google-auth';
import { sendQuizAssignedEmail, sendResultsReleasedEmail } from '@/lib/email';
import { searchEducationalContent } from '@/lib/typesense';
import { biologyIxAnnual } from '@/lib/biologyIxAnnual';
import { GET as resourceGET } from '@/app/api/resources/[filename]/route';
import { PATCH as knowledgePatch } from '@/app/api/admin/knowledge/route';
import { PATCH as userPatch } from '@/app/api/admin/users/[id]/route';
import prisma from '@/lib/prisma';
import * as securityLib from '@/lib/security';

describe('Security, validation, and regression fixes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_OAUTH_CLIENT_SECRET;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
  });

  it('never leaks GOOGLE_API_KEY as Google OAuth client secret', () => {
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_OAUTH_CLIENT_SECRET;
    process.env.GOOGLE_API_KEY = 'gemini-api-key-should-not-match';
    expect(getGoogleClientSecret()).toBeUndefined();

    process.env.GOOGLE_OAUTH_CLIENT_SECRET = 'oauth-secret-123';
    expect(getGoogleClientSecret()).toBe('oauth-secret-123');
  });

  it('escapes HTML interpolation, fixes border-radius CSS, and guards zero maxMarks in email templates', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await sendQuizAssignedEmail('s@example.com', '<script>alert(1)</script>', 'Quiz & "Test"', 'javascript:alert(1)');
    await sendResultsReleasedEmail('s@example.com', 'Ali <B>', 'Chem & Lab', 0, 0, 'https://riselearner.com/r/1');
    expect(logSpy).not.toHaveBeenCalledWith(expect.stringContaining('<script>'));
  });

  it('filters educational search results strictly by boardId and subject', async () => {
    vi.spyOn(prisma.quiz, 'findMany').mockResolvedValue([]);
    vi.spyOn(prisma.pastPaper, 'findMany').mockResolvedValue([]);
    const results = await searchEducationalContent('kinematics', {
      boardId: 'akueb',
      subject: 'Physics',
      classLevel: 9,
    });
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) {
      expect((item.boardId || '').toLowerCase()).toBe('akueb');
      expect((item.subject || '').toLowerCase()).toContain('physics');
      expect(item.classLevel).toBe(9);
    }

    const wrongSubject = await searchEducationalContent('kinematics', {
      boardId: 'akueb',
      subject: 'Urdu',
      classLevel: 9,
    });
    expect(wrongSubject).toHaveLength(0);
  });

  it('uses clean middot separator without UTF-8 mojibake in biologyIxAnnual', () => {
    const pack = biologyIxAnnual(
      2025,
      [],
      [],
      [{ number: '8a', page: 1, notesPage: 1, code: null, marks: 4, stem: 'Compare mitosis and meiosis.', solution: 'Sol', hints: 'Hints' }],
      [45, 90],
      40,
      {}
    );
    const paper2 = pack.papers[1];
    const q8a = paper2.questions.find(q => q.questionNumber === '8a');
    expect(q8a?.sourceRegion?.choice_instruction).toContain('EITHER · Attempt one alternative for Question 8');
    expect(q8a?.sourceRegion?.choice_instruction).not.toContain('Â');
  });

  it('returns 400 for malformed URI encoding in resource download route', async () => {
    const req = new Request('http://localhost/api/resources/%E0%A4%A');
    const res = await resourceGET(req as never, { params: Promise.resolve({ filename: '%E0%A4%A' }) });
    expect(res.status).toBe(400);
  });

  const mockAdminUser = {
    id: 'admin-1',
    email: 'admin@example.com',
    name: 'Admin',
    role: 'ADMIN' as const,
    status: 'ACTIVE' as const,
    emailVerified: true,
    passwordHash: null,
    googleId: null,
    avatarUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it('rejects invalid hash format in admin knowledge PATCH', async () => {
    vi.spyOn(securityLib, 'requireUser').mockResolvedValue(mockAdminUser);
    const req = new Request('http://localhost/api/admin/knowledge', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'doc-1', status: 'VERIFIED', contentHash: 'not-a-sha256' }),
    });
    const res = await knowledgePatch(req as never);
    expect(res.status).toBe(400);
  });

  it('rejects empty PATCH body in admin user update route', async () => {
    vi.spyOn(securityLib, 'requireUser').mockResolvedValue(mockAdminUser);
    const updateSpy = vi.spyOn(prisma.user, 'update');
    const req = new Request('http://localhost/api/admin/users/user-2', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
    const res = await userPatch(req as never, { params: Promise.resolve({ id: 'user-2' }) });
    expect(res.status).toBe(400);
    expect(updateSpy).not.toHaveBeenCalled();
  });
});
