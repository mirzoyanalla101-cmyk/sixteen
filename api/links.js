import { sql, CODE_RE, newId, rateLimited, send } from './_lib.js';

// POST /api/links  { code: 'b...' }  ->  { id }
// The same code always gets the same id (unique constraint on code).

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1024) throw new Error('too large');
  }
  return JSON.parse(raw || '{}');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!sql) return send(res, 503, { error: 'unavailable' });
  if (rateLimited(req)) return send(res, 429, { error: 'slow down' });

  let code;
  try {
    ({ code } = await readJson(req));
  } catch {
    return send(res, 400, { error: 'bad json' });
  }
  if (typeof code !== 'string' || !CODE_RE.test(code)) return send(res, 400, { error: 'bad code' });

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const rows = await sql`
        insert into links (id, code) values (${newId()}, ${code})
        on conflict (code) do update set code = excluded.code
        returning id`;
      if (rows[0]?.id) return send(res, 200, { id: rows[0].id });
    }
    return send(res, 500, { error: 'no id' });
  } catch (e) {
    // An id collision violates the primary key: vanishingly rare, so one retry by the client is fine.
    return send(res, 503, { error: 'unavailable' });
  }
}
