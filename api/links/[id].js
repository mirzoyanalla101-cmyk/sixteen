import { sql, ID_RE, rateLimited, send } from '../_lib.js';

// GET /api/links/:id  ->  { code }

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'method' });
  if (!sql) return send(res, 503, { error: 'unavailable' });
  if (rateLimited(req)) return send(res, 429, { error: 'slow down' });

  const id = String(req.query?.id ?? '');
  if (!ID_RE.test(id)) return send(res, 400, { error: 'bad id' });

  try {
    const rows = await sql`select code from links where id = ${id}`;
    if (!rows.length) return send(res, 404, { error: 'not found' });
    return send(res, 200, { code: rows[0].code });
  } catch {
    return send(res, 503, { error: 'unavailable' });
  }
}
