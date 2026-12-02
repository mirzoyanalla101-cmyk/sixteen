import { useRef } from 'react';
import { store } from '../state/store.js';
import { TRACKS } from '../state/constants.js';
import { setStep } from '../state/edit.js';
import { readValue, applyValue, describe, getMode } from './editMode.js';
import { ensureAudio, audition } from '../audio/engine.js';
import { say } from '../state/status.js';
import { cur } from '../state/pattern.js';

// Pointer gestures on the step grid (mouse, pen and finger are the same code):
//   press an OFF step  -> it turns on; keep dragging to PAINT more steps on
//   press an ON step   -> release in place to turn it off
//                         drag sideways onto another step -> ERASE mode
//                         drag up/down first -> change the property chosen above the grid:
//                         velocity (pitch on Bass/Lead), chance, or nudge
// The whole gesture is one undo step.

const VALUE_PX = 14; // vertical pixels per velocity/pitch step
const SLOP_PX = 6;

function cellAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const c = el?.closest?.('.cell');
  return c ? { i: Number(c.dataset.t), s: Number(c.dataset.s) } : null;
}

export function useGridPointer(focusCell) {
  const drag = useRef(null);

  function onPointerDown(e) {
    const c = cellAt(e.clientX, e.clientY);
    if (!c) return;
    e.preventDefault();
    ensureAudio();
    focusCell(c.i, c.s); // focus first: blurs a knob, which closes its undo step
    e.currentTarget.setPointerCapture(e.pointerId);
    store.begin();
    const st = store.get();
    const p = cur(st);
    const v = p.grid[c.i][c.s];
    drag.current = { ...c, y: e.clientY, mode: v ? 'pending' : 'paint', v0: v ? readValue(st, c.i, c.s) : 0 };
    if (!v) {
      store.update((s) => setStep(s, c.i, c.s, 3));
      audition(c.i, c.s);
    }
  }

  function changeValue(d, e) {
    const delta = Math.round((d.y - e.clientY) / VALUE_PX);
    const before = store.get();
    store.update(applyValue(d.i, d.s, d.v0, delta));
    const st = store.get();
    if (st !== before && getMode() === 'value' && TRACKS[d.i].mel != null) audition(d.i, d.s);
    say(`${TRACKS[d.i].name} step ${d.s + 1}: ${describe(st, d.i, d.s, st.bpm)}`);
  }

  function onPointerMove(e) {
    const d = drag.current;
    if (!d) return;
    const c = cellAt(e.clientX, e.clientY);
    if (d.mode === 'pending') {
      if (c && (c.i !== d.i || c.s !== d.s)) {
        d.mode = 'erase';
        store.update((s) => setStep(s, d.i, d.s, 0));
      } else if (Math.abs(e.clientY - d.y) > SLOP_PX) d.mode = 'value';
    }
    if (d.mode === 'value') changeValue(d, e);
    else if (c && d.mode !== 'pending') store.update((s) => setStep(s, c.i, c.s, d.mode === 'paint' ? 3 : 0));
  }

  function onPointerEnd() {
    const d = drag.current;
    if (!d) return;
    if (d.mode === 'pending') store.update((s) => setStep(s, d.i, d.s, 0)); // a plain tap on an ON step
    drag.current = null;
    store.end();
  }

  return { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd };
}
