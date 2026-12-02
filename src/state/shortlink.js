// Client for the optional short-link API. Every call has a timeout and every
// failure returns null: the app must behave identically with the API dead.

const API = import.meta.env?.VITE_SHORTLINK_API ?? '/api/links';
const TIMEOUT_MS = 2500;

async function call(url, init) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Packed code ('b...') -> short id, or null. */
export async function shorten(code) {
  if (!API) return null;
  const r = await call(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  return typeof r?.id === 'string' ? r.id : null;
}

/** Short id -> packed code, or null. */
export async function resolve(id) {
  if (!API || !/^[A-Za-z0-9]{4,12}$/.test(id)) return null;
  const r = await call(`${API}/${id}`);
  return typeof r?.code === 'string' && r.code.startsWith('b') ? r.code : null;
}
