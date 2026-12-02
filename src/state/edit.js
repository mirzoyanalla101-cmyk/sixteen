import { TRACKS, MAX_CHAIN, DELAY_DIVS, CHANCE, NUDGE_MAX, clamp } from './constants.js';

// Pure, immutable edits. Each returns the SAME object when nothing changed,
// so the store can tell a real edit from a no-op (and skip an undo step).
// Grid and note edits always act on the pattern on screen (st.current).

const lastNote = [0, 0]; // a new melodic step starts on the last note you used
let clipboard = null; // copied pattern (memory only)

const replaceAt = (arr, i, v) => (arr[i] === v ? arr : arr.map((x, j) => (j === i ? v : x)));
const setCell = (rows, i, s, v) => replaceAt(rows, i, replaceAt(rows[i], s, v));

function onPattern(st, fn, idx = st.current) {
  const p = st.patterns[idx];
  const next = fn(p);
  return next === p ? st : { ...st, patterns: replaceAt(st.patterns, idx, next) };
}

/** Set a step in the pattern on screen (or in pattern `idx`, for live recording). */
export function setStep(st, i, s, v, idx = st.current) {
  return onPattern(st, (p) => {
    if (p.grid[i][s] === v) return p;
    let next = { ...p, grid: replaceAt(p.grid, i, replaceAt(p.grid[i], s, v)) };
    if (!v || p.grid[i][s]) return next; // off, or a velocity change: keep chance/nudge
    // A step switched on starts plain: always plays, exactly on the grid.
    next = { ...next, chance: setCell(p.chance, i, s, 0), nudge: setCell(p.nudge, i, s, 0) };
    const m = TRACKS[i].mel;
    return m == null ? next : { ...next, notes: replaceAt(p.notes, m, replaceAt(p.notes[m], s, lastNote[m])) };
  }, idx);
}

export function setNote(st, m, s, n) {
  n = clamp(n, 0, 7);
  lastNote[m] = n;
  return onPattern(st, (p) =>
    p.notes[m][s] === n ? p : { ...p, notes: replaceAt(p.notes, m, replaceAt(p.notes[m], s, n)) });
}

export const setVelocity = (st, i, s, v) => setStep(st, i, s, clamp(v, 1, 3));

/** Chance index 0..3 (always, 75%, 50%, 25%). Up = more likely. */
const onCell = (st, key, i, s, v) =>
  onPattern(st, (p) => {
    const rows = setCell(p[key], i, s, v);
    return rows === p[key] ? p : { ...p, [key]: rows };
  });

export const setChance = (st, i, s, c) => onCell(st, 'chance', i, s, clamp(c, 0, CHANCE.length - 1));

/** Nudge -3..+3 eighths of a step. Up = later. */
export const setNudge = (st, i, s, n) => onCell(st, 'nudge', i, s, clamp(n, -NUDGE_MAX, NUDGE_MAX));

export function setParam(st, i, key, v) {
  if (st.params[i][key] === v) return st;
  return { ...st, params: replaceAt(st.params, i, { ...st.params[i], [key]: v }) };
}

export const setGlobal = (st, key, v) => (st[key] === v ? st : { ...st, [key]: v });

export function setDelay(st, key, v) {
  if (key === 'div') v = clamp(Math.round(v), 0, DELAY_DIVS.length - 1);
  return st.delay[key] === v ? st : { ...st, delay: { ...st.delay, [key]: v } };
}

export const clearGrid = (st) => onPattern(st, (p) => ({ ...p, grid: p.grid.map((r) => r.map(() => 0)) }));

// ---- patterns and the chain ----

export const selectPattern = (st, k) => (st.current === k ? st : { ...st, current: k });
export const toggleSong = (st) => ({ ...st, song: !st.song });

export function copyPattern(st) {
  clipboard = st.patterns[st.current];
  return st;
}
export const hasClipboard = () => clipboard !== null;
export const pastePattern = (st) => (clipboard ? onPattern(st, () => clipboard) : st);

export function chainAdd(st, k) {
  return st.chain.length >= MAX_CHAIN ? st : { ...st, chain: [...st.chain, k] };
}
export function chainRemove(st, idx) {
  return st.chain.length <= 1 ? st : { ...st, chain: st.chain.filter((_, j) => j !== idx) };
}

const DENSITY = { kick: 0.25, snare: 0.14, chh: 0.6, ohh: 0.12, clap: 0.1, tom: 0.12, bass: 0.32, lead: 0.3 };

/** "Vary": a new random row for one track, denser on the beats. */
export function mutate(st, i, rnd = Math.random) {
  const t = TRACKS[i];
  const row = Array.from({ length: 16 }, (_, s) =>
    rnd() < DENSITY[t.id] * (s % 4 ? 1 : 1.8) ? 1 + Math.floor(rnd() * 3) : 0);
  if (t.id === 'kick') row[0] = 3;
  return onPattern(st, (p) => {
    const next = { ...p, grid: replaceAt(p.grid, i, row), chance: replaceAt(p.chance, i, row.map(() => 0)),
      nudge: replaceAt(p.nudge, i, row.map(() => 0)) };
    if (t.mel == null) return next;
    return { ...next, notes: replaceAt(p.notes, t.mel, row.map(() => Math.floor(rnd() * 8))) };
  });
}
