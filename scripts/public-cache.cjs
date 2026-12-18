// Redis accelerates only public ISR reads. Next's file cache remains authoritative
// for regeneration, fallback, and every other request (including API routes).
const { default: FileSystemCache } = require('next/dist/server/lib/incremental-cache/file-system-cache');
const { areTagsExpired } = require('next/dist/server/lib/incremental-cache/tags-manifest.external');
const { serialize, deserialize } = require('node:v8');
const { randomUUID } = require('node:crypto');

const enabled = process.env.RISE_REDIS_DISABLED !== '1' && process.env.RISE_REDIS_SOCKET;
let client;
let generation = randomUUID();
const publicPage = /^\/(?:index|past-papers\/[\w-]+\/digital|akueb\/(?:IX|X|XI|XII)\/[a-z0-9-]+(?:\/(?:digital\/[\w-]+|syllabus|chapter-notes|(?:mcqs\/chapter-wise|crqs|erqs|numericals)(?:\/[\w-]+)?))?)?$/;

function connection() {
  if (!client) {
    const Redis = require('ioredis');
    client = new Redis({
      path: enabled, enableOfflineQueue: false, maxRetriesPerRequest: 0,
      connectTimeout: 200, commandTimeout: 80,
      retryStrategy: n => Math.min(30000, n * 1000),
    });
    client.on('error', () => {}); // Fail open during startup or outages.
    client.on('ready', () => console.info('Private public-page Redis cache ready'));
    client.on('close', () => { generation = randomUUID(); });
  }
  return client.status === 'ready' ? client : null;
}

function eligible(key, kind) {
  // Next 16 prefixes pathnames with the source route namespace. Keep that prefix in Redis.
  const marker = key.indexOf('/$/');
  return enabled && kind === 'APP_PAGE' && publicPage.test(marker < 0 ? key : key.slice(marker + 2));
}

async function store(id, entry) {
  const value = entry?.value;
  if (value?.kind !== 'APP_PAGE' || (value.status ?? 200) !== 200 ||
      value.headers?.['set-cookie'] || entry.cacheControl?.revalidate === 0) return;
  try {
    const redis = connection();
    if (!redis) return;
    const bytes = serialize(entry);
    if (bytes.length <= 4 * 1024 * 1024) await redis.set(id, bytes);
  } catch { /* Next still has the page. */ }
}

module.exports = class PublicCache extends FileSystemCache {
  async get(key, ctx) {
    if (!eligible(key, ctx.kind)) return super.get(key, ctx);
    const id = 'rise:page:' + generation + ':' + key;
    try {
      const raw = await connection()?.getBuffer(id);
      if (raw) {
        const entry = deserialize(raw);
        const tags = entry.value.headers?.['x-next-cache-tags'];
        if (typeof tags === 'string' && areTagsExpired(tags.split(','), entry.lastModified)) return null;
        entry.value.headers = { ...entry.value.headers, 'x-rise-cache': 'HIT' };
        return entry;
      }
    } catch { /* Fall through to Next. */ }
    const entry = await super.get(key, ctx);
    if (entry) await store(id, entry);
    return entry;
  }

  async set(key, value, ctx) {
    const id = 'rise:page:' + generation + ':' + key;
    const lastModified = Date.now();
    await super.set(key, value, ctx);
    if (eligible(key, value?.kind)) await store(id, { value, lastModified, cacheControl: ctx.cacheControl });
  }

  async revalidateTag(tags, durations) {
    // Change namespace even if Redis is down. In-flight reads cannot repopulate
    // the new namespace. The private instance evicts old entries by LRU.
    generation = randomUUID();
    return super.revalidateTag(tags, durations);
  }
};
