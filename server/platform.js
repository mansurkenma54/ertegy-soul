'use strict';

const { createHash } = require('node:crypto');
const { isIP } = require('node:net');

const counters = new Map();
const cache = new Map();
const CAPACITY = 2500;

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}
function peer(req) {
  const forwarded = String(req.headers['x-vercel-forwarded-for'] || '').split(',')[0].trim();
  return process.env.VERCEL && isIP(forwarded) ? forwarded : req.socket?.remoteAddress || 'unknown';
}
function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return !['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']);
  const allowed = process.env.SITE_ORIGIN || (process.env.VERCEL_ENV === 'production' ?
    'https://ertegy-soul.vercel.app' : undefined);
  // An Origin matching the actual routed host is valid for previews and local development.
  if (allowed) return origin === allowed;
  try {
    const url = new URL(origin);
    return /^https?:$/.test(url.protocol) && url.host === req.headers.host;
  } catch { return false; }
}
function redisReady() {
  return Boolean((process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) &&
    (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN));
}
async function redis(...command) {
  const response = await fetch(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL, {
    method: 'POST', headers: { Authorization: 'Bearer ' + (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN),
      'Content-Type': 'application/json' },
    body: JSON.stringify(command), signal: AbortSignal.timeout(2600)
  });
  if (!response.ok) throw new Error('Storage unavailable');
  const envelope = await response.json();
  if (envelope.error) throw new Error('Storage command failed');
  return envelope.result;
}
function localQuota(key, maximum, period) {
  const now = Date.now();
  if (counters.size >= CAPACITY) for (const [entry, value] of counters) if (value.expiry < now) counters.delete(entry);
  let current = counters.get(key);
  if (!current || current.expiry < now) {
    if (!current && counters.size >= CAPACITY) return false;
    current = { count: 0, expiry: now + period * 1000 };
    counters.set(key, current);
  }
  return ++current.count <= maximum;
}
const QUOTA_SCRIPT = [
  'local n=redis.call("INCR",KEYS[1])',
  'if n==1 then redis.call("EXPIRE",KEYS[1],ARGV[1]) end',
  'return n'
].join('\n');
async function quota(key, maximum, seconds) {
  const namespaced = 'ertegy:v1:quota:' + key;
  if (redisReady()) return Number(await redis('EVAL', QUOTA_SCRIPT, 1, namespaced, seconds)) <= maximum;
  return localQuota(namespaced, maximum, seconds);
}
async function cached(key) {
  const namespaced = 'ertegy:v1:cache:' + key;
  if (redisReady()) return await redis('GET', namespaced);
  const entry = cache.get(namespaced);
  if (entry?.expiry > Date.now()) return entry.data;
  cache.delete(namespaced);
  return null;
}
async function remember(key, data, seconds) {
  const namespaced = 'ertegy:v1:cache:' + key;
  if (redisReady()) return await redis('SET', namespaced, data, 'EX', seconds);
  if (cache.size >= 20) cache.delete(cache.keys().next().value);
  cache.set(namespaced, { data, expiry: Date.now() + seconds * 1000 });
}
function jsonBody(req, limit) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return null;
  if (Number(req.headers['content-length']) > limit) return null;
  try {
    const data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    return data && typeof data === 'object' && !Array.isArray(data) &&
      Buffer.byteLength(JSON.stringify(data)) <= limit ? data : null;
  } catch { return null; }
}
module.exports = { hash, peer, originAllowed, redisReady, redis, quota, cached, remember, jsonBody };
