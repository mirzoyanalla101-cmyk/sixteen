import { useSyncExternalStore } from 'react';
import { kitState } from './kits.js';

// One immutable state object for the whole instrument, outside React so the
// audio scheduler can read it without a render. Undo stores whole snapshots:
// a state is ~1 KB, 100 of them is nothing.

const LIMIT = 100;
let state = kitState(0);
let before = null; // state at the start of the current gesture
const past = [];
const future = [];
const subs = new Set();

const emit = () => subs.forEach((f) => f());
function push(prev) {
  past.push(prev);
  if (past.length > LIMIT) past.shift();
  future.length = 0;
}

export const store = {
  get: () => state,
  subscribe(f) {
    subs.add(f);
    return () => subs.delete(f);
  },
  /** Change state without touching history (used inside a gesture). */
  update(fn) {
    const next = fn(state);
    if (next === state) return;
    state = next;
    emit();
  },
  /** Start a gesture: everything until end() is ONE undo step. */
  begin() {
    if (before === null) before = state;
  },
  end() {
    if (before !== null && before !== state) push(before);
    before = null;
  },
  /** A single undoable change. */
  commit(fn) {
    store.end();
    const prev = state;
    store.update(fn);
    if (state !== prev) push(prev);
  },
  /** Replace everything (boot, kit load). Undoable unless told otherwise. */
  replace(next, undoable = true) {
    store.end();
    if (undoable) push(state);
    state = next;
    emit();
  },
  undo() {
    store.end();
    if (!past.length) return;
    future.push(state);
    state = past.pop();
    emit();
  },
  redo() {
    store.end();
    if (!future.length) return;
    past.push(state);
    state = future.pop();
    emit();
  },
  canUndo: () => past.length > 0,
  canRedo: () => future.length > 0,
};

export const useInstrument = () => useSyncExternalStore(store.subscribe, store.get);
