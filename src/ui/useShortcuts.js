import { useEffect } from 'react';
import { store } from '../state/store.js';
import { TRACKS } from '../state/constants.js';
import { toggle, hit } from '../audio/engine.js';

// Global keys. The grid and the knobs stop propagation for the keys they own,
// so Space on a focused step toggles it instead of starting playback.
//   Space        play / stop
//   1-8          play a track's sound (pads)
//   Ctrl/Cmd+Z   undo, +Shift (or Ctrl+Y) redo

export function useShortcuts(onSelect) {
  useEffect(() => {
    function onKey(e) {
      const t = e.target;
      if (t.closest?.('input, textarea, select')) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      } else if (mod && k === 'y') {
        e.preventDefault();
        store.redo();
      } else if (e.key === ' ' && !t.closest?.('button, .knob, summary')) {
        e.preventDefault();
        toggle();
      } else if (!mod && /^[1-8]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (i < TRACKS.length) {
          hit(i);
          onSelect(i);
        }
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onSelect]);
}
