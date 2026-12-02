import { STEPS, PATTERNS, VERSION, MAX_CHAIN } from './constants.js';

// A pattern is the grid (8 x 16 velocities) plus the two melodic note rows.
// The instrument holds four; `current` is the one on screen, `chain` the song.

const rows = (n, v) => Array.from({ length: n }, () => Array(STEPS).fill(v));

export const emptyPattern = () => ({
  grid: rows(8, 0),
  notes: rows(2, 0),
  chance: rows(8, 0), // index into CHANCE: 0 = always
  nudge: rows(8, 0), // -3..+3 eighths of a step
});

/** Version-2 patterns had no chance/nudge: add the defaults. */
export const withMods = (p) => ({ chance: rows(8, 0), nudge: rows(8, 0), ...p });

export const isEmptyPattern = (p) => p.grid.every((r) => r.every((v) => v === 0));

/** The pattern being edited. */
export const cur = (st) => st.patterns[st.current];

/** Which pattern plays in bar n of the song (or the edited one when song mode is off). */
export function patternForBar(st, n) {
  if (!st.song) return st.current;
  return st.chain[n % st.chain.length];
}

export const DEFAULT_DELAY = { div: 1, feedback: 0.35, tone: 0.5 };

/** A version-2 state upgraded to version 3. */
export function migrateV2(o) {
  return { ...o, v: VERSION, patterns: o.patterns.map(withMods) };
}

/** A version-1 state (one pattern, four knobs per track) upgraded to the current version. */
export function migrateV1(o) {
  const patterns = [withMods({ grid: o.grid, notes: o.notes })];
  while (patterns.length < PATTERNS) patterns.push(emptyPattern());
  return {
    v: VERSION,
    kit: o.kit ?? -1,
    bpm: o.bpm,
    swing: o.swing,
    master: o.master,
    patterns,
    current: 0,
    song: false,
    chain: [0],
    params: o.params.map((p) => ({ ...p, send: 0 })),
    delay: { ...DEFAULT_DELAY },
  };
}

const isGrid = (g) => Array.isArray(g) && g.length === 8 && g.every((r) => Array.isArray(r) && r.length === STEPS);
const isNotes = (n) => Array.isArray(n) && n.length === 2 && n.every((r) => Array.isArray(r) && r.length === STEPS);

/** Shape check for anything read from storage. */
export function isValidState(o) {
  return !!o && o.v === VERSION &&
    Array.isArray(o.patterns) && o.patterns.length === PATTERNS &&
    o.patterns.every((p) => isGrid(p.grid) && isNotes(p.notes) && isGrid(p.chance) && isGrid(p.nudge)) &&
    Number.isInteger(o.current) && o.current >= 0 && o.current < PATTERNS &&
    Array.isArray(o.chain) && o.chain.length >= 1 && o.chain.length <= MAX_CHAIN &&
    Array.isArray(o.params) && o.params.length === 8 && typeof o.delay === 'object';
}

export function isValidV2(o) {
  return !!o && o.v === 2 && Array.isArray(o.patterns) && o.patterns.length === PATTERNS &&
    o.patterns.every((p) => isGrid(p.grid) && isNotes(p.notes)) && Array.isArray(o.chain) && typeof o.delay === 'object';
}

export function isValidV1(o) {
  return !!o && o.v === 1 && isGrid(o.grid) && isNotes(o.notes) && Array.isArray(o.params) && o.params.length === 8;
}
