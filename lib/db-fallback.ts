const PRISMA_UNAVAILABLE_CODES = new Set([
  'P1001', // Can't reach database server
  'P1002', // Database server timed out
  'P1008', // Operations timed out
  'P1017', // Server closed the connection
  'P2021', // Table does not exist
  'P2022', // Column does not exist
  'P2024', // Connection pool timeout
]);

const PG_UNAVAILABLE_SQLSTATES = new Set([
  '42P01', // undefined_table
  '42703', // undefined_column
  '08001', // sqlclient_unable_to_establish_sqlconnection
  '08006', // connection_failure
  '57P01', // admin_shutdown
]);

export function isDbUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as {
    name?: string;
    code?: string;
    errorCode?: string;
    message?: string;
    meta?: { code?: string };
  };
  if (
    err.name === 'PrismaClientInitializationError' ||
    err.name === 'PrismaClientRustPanicError'
  ) {
    return true;
  }
  const code = err.code ?? err.errorCode ?? '';
  if (PRISMA_UNAVAILABLE_CODES.has(code)) return true;
  if (code === 'P2010' && PG_UNAVAILABLE_SQLSTATES.has(err.meta?.code ?? '')) {
    return true;
  }
  if (typeof err.message === 'string') {
    const msg = err.message;
    if (
      msg.includes("Can't reach database server") ||
      msg.includes('ECONNREFUSED') ||
      msg.includes('ETIMEDOUT') ||
      msg.includes('Connection terminated unexpectedly')
    ) {
      return true;
    }
  }
  return false;
}

export async function withOptionalDbFallback<T>(
  work: Promise<T> | (() => Promise<T>),
  fallback: T | (() => T),
): Promise<T> {
  try {
    return await (typeof work === 'function' ? work() : work);
  } catch (error) {
    if (isDbUnavailableError(error)) {
      return typeof fallback === 'function' ? (fallback as () => T)() : fallback;
    }
    throw error;
  }
}
