import { useEffect } from 'react';
import { engine } from '../audio/engine.js';
import { STEPS } from '../state/constants.js';
import { store } from '../state/store.js';

// The playhead follows the audio, never leads it: each animation frame asks
// the scheduler which step is audible on the audio clock and writes it to ONE
// data attribute on the grid (and the sounding pattern on <body>). CSS does the rest, so React never re-renders at
// 60 fps for this.

export const PLAYHEAD_CSS = Array.from({ length: STEPS }, (_, s) =>
  `.grid[data-step="${s}"] .cell[data-s="${s}"]`).join(',') + '{box-shadow:inset 0 0 0 2px var(--ink)}' +
  Array.from({ length: STEPS }, (_, s) =>
    `.grid[data-step="${s}"] .cell.on[data-s="${s}"]::after`).join(',') +
  '{content:"";position:absolute;inset:3px;border-radius:4px;border:2px solid var(--unit)}';

export function usePlayhead(gridRef) {
  useEffect(() => {
    let raf = 0;
    let shown = '';
    let shownPat = '';
    const frame = () => {
      const a = engine.audibleStep();
      // Light the column only when the pattern on screen is the one sounding.
      const s = a && a.pattern === store.get().current ? String(a.step) : '-1';
      if (s !== shown && gridRef.current) {
        gridRef.current.dataset.step = s;
        shown = s;
      }
      const p = a ? String(a.pattern) : '';
      if (p !== shownPat) {
        document.body.dataset.playing = p; // the pattern bar marks the sounding pattern via CSS
        shownPat = p;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [gridRef]);
}
