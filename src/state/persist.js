import { kitState } from './kits.js';
import { fromCode } from './share.js';
import { store } from './store.js';
import { isValidState, isValidV1, isValidV2, migrateV1, migrateV2 } from './pattern.js';

const KEY = 'sixteen.v3';
// Older keys are read once and upgraded, so nobody loses a beat when the app updates.
const V2_KEY = 'sixteen.v2';
const V1_KEY = 'sixteen.v1';

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function loadLocal() {
  const o = read(KEY);
  if (isValidState(o)) return o;
  const v2 = read(V2_KEY);
  if (isValidV2(v2)) return migrateV2(v2);
  const v1 = read(V1_KEY);
  return isValidV1(v1) ? migrateV1(v1) : null;
}

/**
 * Decide the first state, synchronously, before the first render:
 * a share link wins, then the last local session, then the first kit.
 * '#s-<id>' short links resolve later (they need the network).
 */
export function bootState(hash = location.hash.slice(1)) {
  const local = loadLocal();
  const fallback = local || kitState(0);
  if (hash.startsWith('b')) {
    const r = fromCode(hash);
    if (r.state) return { state: r.state, from: 'link', samples: r.samples || 0 };
    return { state: fallback, from: local ? 'local' : 'kit', error: r.error };
  }
  if (hash.startsWith('s-')) return { state: fallback, from: local ? 'local' : 'kit', shortId: hash.slice(2) };
  return { state: fallback, from: local ? 'local' : 'kit' };
}

/** Debounced writes; a final write on pagehide covers an accidental tab close. */
export function startPersistence(onError) {
  let timer = null;
  const save = () => {
    clearTimeout(timer);
    try {
      localStorage.setItem(KEY, JSON.stringify(store.get()));
    } catch {
      onError?.();
    }
  };
  const unsub = store.subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(save, 300);
  });
  window.addEventListener('pagehide', save);
  save(); // write once now: a beat opened from a link must survive a reload (the hash is cleared)
  return () => {
    unsub();
    window.removeEventListener('pagehide', save);
  };
}

export function clearHash() {
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch {
    /* sandboxed frames may refuse; harmless */
  }
}
