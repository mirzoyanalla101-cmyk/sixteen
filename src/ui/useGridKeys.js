import { store } from '../state/store.js';
import { STEPS, TRACKS } from '../state/constants.js';
import { setStep } from '../state/edit.js';
import { readValue, applyValue, describe } from './editMode.js';
import { say } from '../state/status.js';
import { audition } from '../audio/engine.js';
import { cur } from '../state/pattern.js';

// Keyboard on the grid: one roving focus (only one cell is in the tab order).
//   arrows         move (wraps)
//   Space / Enter  toggle
//   Shift + up/down  the property chosen above the grid (velocity/pitch, chance, nudge)
//   Delete / Backspace  clear the step
// Every key press that changes something is its own undo step.

export function useGridKeys(focusCell) {
  return function onKeyDown(e) {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    // Read the position from the focused cell itself, not from React state that may lag focus.
    const i = Number(cell.dataset.t);
    const s = Number(cell.dataset.s);
    const p = cur(store.get());
    const v = p.grid[i][s];

    if (e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      if (v) {
        const d = e.key === 'ArrowUp' ? 1 : -1;
        store.commit(applyValue(i, s, readValue(store.get(), i, s), d));
        audition(i, s);
        const after = store.get();
        say(`${TRACKS[i].name} step ${s + 1}: ${describe(after, i, s, after.bpm)}`);
      }
    } else if (e.key === 'ArrowRight') focusCell(i, (s + 1) % STEPS);
    else if (e.key === 'ArrowLeft') focusCell(i, (s + STEPS - 1) % STEPS);
    else if (e.key === 'ArrowDown') focusCell((i + 1) % TRACKS.length, s);
    else if (e.key === 'ArrowUp') focusCell((i + TRACKS.length - 1) % TRACKS.length, s);
    else if (e.key === ' ' || e.key === 'Enter') {
      store.commit((x) => setStep(x, i, s, v ? 0 : 3));
      if (!v) audition(i, s);
    } else if (e.key === 'Delete' || e.key === 'Backspace') store.commit((x) => setStep(x, i, s, 0));
    else return;
    e.preventDefault();
    e.stopPropagation(); // Space here toggles a step, it must not also start playback
  };
}
