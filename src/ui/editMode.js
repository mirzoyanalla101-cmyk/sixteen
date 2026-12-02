import { useSyncExternalStore } from 'react';
import { TRACKS, NOTE_NAMES, VEL_NAMES, CHANCE_NAMES, NUDGE_DIV } from '../state/constants.js';
import { setNote, setVelocity, setChance, setNudge } from '../state/edit.js';
import { cur } from '../state/pattern.js';

// What a vertical drag (or Shift+up/down) on a lit step changes. One gesture,
// three meanings, chosen in the bar above the grid. UI state only: not saved,
// not undoable, not in links.
//   value  -> velocity on drums, pitch on Bass/Lead
//   chance -> how often the step plays (up = more often)
//   nudge  -> early/late by eighths of a step (up = later)

export const MODES = [
  { id: 'value', label: 'Velocity / pitch' },
  { id: 'chance', label: 'Chance' },
  { id: 'nudge', label: 'Nudge' },
];

let mode = 'value';
const subs = new Set();
export const getMode = () => mode;
export function setMode(m) {
  mode = m;
  subs.forEach((f) => f());
}
export const useEditMode = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), getMode);

/** The current value of the active property at a cell (a number to drag from). */
export function readValue(st, i, s) {
  const p = cur(st);
  const m = TRACKS[i].mel;
  if (mode === 'chance') return p.chance[i][s];
  if (mode === 'nudge') return p.nudge[i][s];
  return m != null ? p.notes[m][s] : p.grid[i][s];
}

/** Returns an edit function for "start value + delta steps up". */
export function applyValue(i, s, start, delta) {
  const m = TRACKS[i].mel;
  if (mode === 'chance') return (st) => setChance(st, i, s, start - delta); // up = index down = likelier
  if (mode === 'nudge') return (st) => setNudge(st, i, s, start + delta);
  if (m != null) return (st) => setNote(st, m, s, start + delta);
  return (st) => setVelocity(st, i, s, start + delta);
}

/** Words for the status line, e.g. "Snare step 5: plays 50% of the time". */
export function describe(st, i, s, bpm) {
  const p = cur(st);
  const m = TRACKS[i].mel;
  if (mode === 'chance') return `plays ${p.chance[i][s] ? CHANCE_NAMES[p.chance[i][s]] + ' of the time' : 'every time'}`;
  if (mode === 'nudge') {
    const n = p.nudge[i][s];
    const ms = Math.round((Math.abs(n) * 15000) / bpm / NUDGE_DIV);
    return n ? `nudged ${n > 0 ? 'late' : 'early'} by ${Math.abs(n)}/${NUDGE_DIV} step (${ms} ms)` : 'exactly on the grid';
  }
  return m != null ? `note ${NOTE_NAMES[p.notes[m][s]]}` : VEL_NAMES[p.grid[i][s]];
}
