/* HTTP integration checks run only against an isolated test database. */
const { PrismaClient } = require('@prisma/client');
const { randomBytes, createHash, scryptSync } = require('node:crypto');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.includes('_test')) throw new Error('A dedicated TEST_DATABASE_URL is required.');
const db = new PrismaClient({ datasources: { db: { url } } });
const port = Number(process.env.TEST_PORT || 3102), base = 'http://localhost:' + port;
let child, gradingWorker;
const password = 'Local-smoke-test-Password!42';
async function main() {
  const salt = randomBytes(16).toString('hex'), passwordHash = 'scrypt:' + salt + ':' + scryptSync(password, salt, 64).toString('hex');
  const student = await db.user.upsert({ where: { email: 'browser-smoke@example.test' }, create: { email: 'browser-smoke@example.test', name: 'Browser Test Student', passwordHash }, update: { passwordHash, status: 'ACTIVE' } });
  const teacher = await db.user.upsert({ where: { email: 'smoke-teacher@example.test' }, create: { email: 'smoke-teacher@example.test', name: 'Test Teacher', role: 'TEACHER' }, update: {} });
  const other = await db.user.upsert({ where: { email: 'smoke-other@example.test' }, create: { email: 'smoke-other@example.test', name: 'Other Teacher', role: 'TEACHER' }, update: {} });
  async function token(user) { const value = randomBytes(32).toString('hex'); await db.userSession.create({ data: { userId: user.id, token: createHash('sha256').update(value).digest('hex'), expiresAt: new Date(Date.now() + 3600000) } }); return value; }
  const teacherToken = await token(teacher), otherToken = await token(other);
  if (process.env.TEST_EXTERNAL_SERVER !== '1') child = spawn(process.execPath, [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(port)], { env: { ...process.env, DATABASE_URL: url, NEXT_PUBLIC_APP_URL: base }, windowsHide: true, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base + '/api/auth/me')).ok) break; } catch {} await new Promise(resolve => setTimeout(resolve, 500)); }
  async function call(route, method = 'GET', body, bearer) {
    const response = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', Origin: base, ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, data: await response.json(), response };
  }
  assert.equal((await call('/api/auth/login', 'POST', { demoRole: 'admin' })).status, 400);
  assert.equal((await call('/api/auth/otp', 'POST', { action: 'google', identifier: student.email })).status, 400);
  assert.equal((await call('/api/auth/otp', 'POST', { action: 'verify', identifier: student.email, otp: '123456' })).status, 401);
  const login = await call('/api/auth/login', 'POST', { email: student.email, password });
  assert.equal(login.status, 200);
  const studentToken = login.response.headers.get('set-cookie').match(/mcqs_session=([^;]+)/)[1];
  if (process.env.TEST_PUBLIC_CACHE === '1') {
    const endpoint = '/api/admin/cache';
    assert.equal((await call(endpoint, 'POST')).status, 401);
    assert.equal((await call(endpoint, 'POST', {}, studentToken)).status, 403);
    assert.equal((await call(endpoint, 'POST', {}, teacherToken)).status, 403);
    const admin = await db.user.create({ data: { email: randomBytes(12).toString('hex') + '@example.test', name: 'Cache Test', role: 'ADMIN' } });
    const adminToken = await token(admin);
    const crossOrigin = await fetch(base + endpoint, { method: 'POST', headers: { Origin: 'https://example.invalid', Authorization: 'Bearer ' + adminToken } });
    assert.equal(crossOrigin.status, 403);
    const signed = { Cookie: 'mcqs_session=' + studentToken };
    for (const headers of [signed, {}]) {
      const me = await fetch(base + '/api/auth/me', { headers });
      assert.match(me.headers.get('cache-control') || '', /no-store/);
      assert.equal((await me.text()).includes(student.email), headers === signed);
    }
    for (const route of [
      '/akueb/IX/physics/syllabus', '/akueb/IX/islamiyat/mcqs/chapter-wise',
      '/akueb/IX/islamiyat/crqs', '/akueb/IX/islamiyat/erqs',
      '/akueb/IX/islamiyat', '/akueb/IX/physics', '/past-papers/PHY-IX-2026-P1',
      '/akueb/IX/islamiyat/pastpapers?source=iIX-past-2022-1',
      '/akueb/IX/islamiyat/pastpapers?source=iIX-past-2022-1-ur',
      '/akueb/X/pakistan-studies/model-papers?source=pX-model-2023-1',
    ]) {
      for (const headers of [signed, {}]) {
        const start = Date.now();
        const page = await fetch(base + route, { headers });
        const html = await page.text();
        const cache = page.headers.get('x-nextjs-cache');
        console.log(route, page.status, cache, Date.now() - start, 'ms');
        assert.equal(page.status, 200);
        assert.equal(page.headers.has('set-cookie'), false);
        assert.ok(!html.includes(student.email) && !html.includes(studentToken));
        if (headers !== signed) assert.equal(cache, 'HIT', route);
        const source = new URL(base + route).searchParams.get('source');
        if (source) assert.ok(html.includes(source), route);
      }
    }
    const documentHeaders = { 'Sec-Fetch-Dest': 'document', Accept: 'text/html' };
    for (const [path, age] of [['/', 300], ['/akueb/IX/physics', 900], ['/past-papers/PHY-IX-2026-P1', 3600], ['/akueb/IX/islamiyat/mcqs/chapter-wise', 3600]]) {
      const page = await fetch(base + path, { headers: documentHeaders });
      await page.text();
      console.log('Browser policy', path, page.headers.get('cache-control'));
      assert.equal(page.headers.get('cache-control'), 'private, max-age=' + age + ', must-revalidate');
    }
    const cleared = await call(endpoint, 'POST', {}, adminToken);
    assert.equal(cleared.status, 200, JSON.stringify(cleared.data));
    assert.match(cleared.response.headers.get('cache-control'), /no-store/);
    for (const path of ['/akueb/IX/physics/syllabus', '/akueb/IX/islamiyat/crqs', '/akueb/IX/islamiyat/pastpapers?source=iIX-past-2022-1-ur']) {
      const response = await fetch(base + path);
      await response.text();
      console.log('After refresh', path, response.headers.get('x-nextjs-cache'));
      assert.equal(response.headers.get('x-nextjs-cache'), 'MISS', path);
    }
    assert.equal((await call('/api/auth/me', 'GET', undefined, studentToken)).data.user.email, student.email);
    await db.userSession.deleteMany({ where: { userId: admin.id } });
    await db.user.delete({ where: { id: admin.id } });
  }
  assert.equal((await call('/api/quizzes', 'POST', { title: 'Unauthorized' }, studentToken)).status, 403);
  assert.equal((await call('/api/ingest/run', 'POST', { resourceType: 'all_defaults' })).status, 401);
  const created = await call('/api/quizzes', 'POST', { title: 'Secure HTTP Exam', status: 'PUBLISHED', visibility: 'PUBLIC', durationMin: 15,
    settings: { showCorrectAnswers: true, resultVisibility: 'IMMEDIATE' }, questions: [{ stemText: 'Which unit measures force?', questionType: 'MCQ_SINGLE', marks: 2, options: [{ id: 'a', text: 'Newton', isCorrect: true }, { id: 'b', text: 'Watt', isCorrect: false }] }] }, teacherToken);
  assert.equal(created.status, 200, JSON.stringify(created.data)); const id = created.data.quizId;
  const lookup = await call('/api/quizzes/by-code?code=' + created.data.code);
  assert.equal(lookup.status, 200); assert.ok(!JSON.stringify(lookup.data).includes('isCorrect'));
  assert.equal((await call('/api/quizzes/' + id + '?mode=edit', 'GET', undefined, studentToken)).status, 403);
  const started = await call('/api/quizzes/' + id + '/attempt', 'POST', {}, studentToken);
  assert.equal(started.status, 200); const attempt = started.data.attempt;
  assert.ok(!JSON.stringify(attempt).includes('isCorrect'));
  const answer = { attemptId: attempt.id, questionId: attempt.questions[0].id, version: 0, answerPayload: { selectedOptionId: 'a' } };
  assert.equal((await call('/api/quizzes/' + id + '/attempt/answer', 'POST', { ...answer, answerPayload: { ...answer.answerPayload, isCorrect: true } }, studentToken)).status, 400);
  assert.equal((await call('/api/quizzes/' + id + '/attempt/answer', 'POST', answer, studentToken)).status, 200);
  assert.equal((await call('/api/quizzes/' + id + '/results?attemptId=' + attempt.id, 'GET', undefined, studentToken)).status, 403);
  const receipt = await call('/api/quizzes/' + id + '/attempt/submit', 'POST', { attemptId: attempt.id }, studentToken);
  assert.ok([200,202].includes(receipt.status));
  assert.equal((await call('/api/quizzes/' + id + '/attempt/status?attemptId=' + attempt.id, 'GET', undefined, otherToken)).status,403);
  if(receipt.status===202) {
    const pending=await call('/api/quizzes/' + id + '/results?attemptId=' + attempt.id,'GET',undefined,studentToken);
    assert.equal(pending.data.result.processing,true);assert.equal(pending.data.result.canViewCorrectAnswers,false);
    assert.ok(!JSON.stringify(pending.data.result).includes('isCorrect'));
    assert.equal((await call('/api/quizzes/' + id + '/attempt/answer','POST',{...answer,version:1},studentToken)).status,409);
    gradingWorker=spawn(process.execPath,['node_modules/tsx/dist/cli.mjs','scripts/job-worker.ts'],{windowsHide:true,stdio:'ignore',env:{...process.env,DATABASE_URL:url,WORKER_KINDS:'EXAM_GRADE',WORKER_ONCE:'0'}});
    for(let i=0;i<80;i++) {const state=await call('/api/quizzes/' + id + '/attempt/status?attemptId=' + attempt.id,'GET',undefined,studentToken);if(state.data.status!=='SUBMITTED')break;await new Promise(resolve=>setTimeout(resolve,250));}
  }
  const result = await call('/api/quizzes/' + id + '/results?attemptId=' + attempt.id, 'GET', undefined, studentToken);
  assert.equal(result.status, 200); assert.equal(result.data.result.score, 2);
  const storedAnswer = await db.quizAnswer.findFirst({ where: { attemptId: attempt.id } });
  assert.equal((await call('/api/quizzes/' + id + '/grade', 'POST', { quizAnswerId: storedAnswer.id, awardedMarks: 0 }, otherToken)).status, 403);
  assert.equal((await call('/api/quizzes/' + id + '/results?attemptId=' + attempt.id, 'GET', undefined, otherToken)).status, 403);
  assert.equal((await call('/api/quizzes', 'POST', { id, title: 'Changed', status: 'PUBLISHED', questions: [{ stemText: 'Changed', options: [{ text: 'One', isCorrect: true }, { text: 'Two', isCorrect: false }] }] }, teacherToken)).status, 409);
  console.log('HTTP integration checks passed: login bypasses, roles, hidden keys, answer validation, scoring, ownership and frozen exams.');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (child) child.kill(); if(gradingWorker)gradingWorker.kill('SIGTERM'); await db.$disconnect(); });
