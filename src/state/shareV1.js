import { STEPS, BPM, SWING, clamp } from './constants.js';
import { migrateV1 } from './pattern.js';

// Decoder for version-1 links (one pattern, four knobs per track, 84 bytes).
// Kept forever: a link someone sent last month must still open.
//   [0] 1 · [1] bpm-40 · [2] swing · [3] master · [4..35] grid 2 bits/step
//   [36..51] notes 4 bits/step · [52..83] 8 tracks x 4 knobs

export const V1_BYTES = 84;
const V1_KEYS = ['vol', 'tone', 'decay', 'pan'];

export function unpackV1(b) {
  if (b.length !== V1_BYTES) return { error: 'damaged' };
  let k = 1;
  const st = { v: 1, kit: -1, grid: [], notes: [[], []], params: [] };
  st.bpm = clamp(b[k++] + 40, BPM.min, BPM.max);
  st.swing = clamp(b[k++], SWING.min, SWING.max);
  st.master = b[k++] / 255;
  for (let i = 0; i < 8; i++) {
    st.grid[i] = [];
    for (let s = 0; s < STEPS; s += 4) {
      const x = b[k++];
      for (let j = 0; j < 4; j++) st.grid[i][s + j] = (x >> (2 * j)) & 3;
    }
  }
  for (let m = 0; m < 2; m++)
    for (let s = 0; s < STEPS; s += 2) {
      const x = b[k++];
      st.notes[m][s] = Math.min(x & 15, 7);
      st.notes[m][s + 1] = Math.min(x >> 4, 7);
    }
  for (let i = 0; i < 8; i++) {
    st.params[i] = {};
    for (const p of V1_KEYS) st.params[i][p] = b[k++] / 255;
  }
  return { state: migrateV1(st) };
}
