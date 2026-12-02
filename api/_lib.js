import { neon } from '@neondatabase/serverless';
import { createHash, randomBytes } from 'node:crypto';

// Shared helpers for the two serverless functions. Files starting with "_"
// are not exposed as routes by Vercel.

export const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;

/** What the app produces: 'b' + base64url. 112 chars (v1) up to about 850 (v4, four dense patterns). */
export const CODE_RE = /^b[A-Za-z0-9_-]{100,1200}$/;
export const ID_RE = /^[A-Za-z0-9]{7}$/;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export function newId() {
  const bytes = randomBytes(7);
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}

// Rate limit: 20 requests a minute per client, in memory per warm instance.
// The client key is a salted hash that is never stored or logged, so no
// personal data exists anywhere. (Per-instance memory is a soft limit; see README.)
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const SALT = randomBytes(16).toString('hex');
const hits = new Map();

export function rateLimited(req) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const key = createHash('sha256').update(SALT + ip).digest('base64url').slice(0, 16);
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(key, { start: now, n: 1 });
    if (hits.size > 10_000) hits.clear();
    return false;
  }
  entry.n++;
  return entry.n > MAX_PER_WINDOW;
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', status === 200 && body.code ? 'public, max-age=31536000, immutable' : 'no-store');
  res.end(JSON.stringify(body));
}
