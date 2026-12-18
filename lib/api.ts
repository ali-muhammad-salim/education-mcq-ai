import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { randomUUID } from 'node:crypto';

export const PRIVATE_NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  Vary: 'Cookie, Authorization',
} as const;

export function privateJson(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set('Cache-Control', PRIVATE_NO_STORE_HEADERS['Cache-Control']);
  headers.set('Vary', PRIVATE_NO_STORE_HEADERS.Vary);
  return NextResponse.json(body, { ...init, headers });
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export function apiError(error: unknown) {
  const requestId = randomUUID();
  if (error instanceof ZodError) return privateJson({ success: false, error: { code: 'INVALID_INPUT', message: 'Please check the supplied information.', details: error.flatten() }, requestId }, { status: 400 });
  if (error instanceof SyntaxError) return privateJson({ success: false, error: { code: 'INVALID_JSON', message: 'Invalid JSON body.' }, requestId }, { status: 400 });
  if (error instanceof ApiError) return privateJson({ success: false, error: { code: error.code, message: error.message }, requestId }, { status: error.status });
  console.error('Request failed', { requestId, error });
  return privateJson({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Unable to complete the request. Please retry.' }, requestId }, { status: 503 });
}
