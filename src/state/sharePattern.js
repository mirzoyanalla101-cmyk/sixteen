import { STEPS, NUDGE_MAX, clamp } from './constants.js';
import { emptyPattern } from './pattern.js';

// One pattern, packed:
//   32 bytes grid  (2 bits per step: velocity 0..3, 4 steps per byte, 8 tracks)
//   16 bytes notes (4 bits per step: scale index 0..7, 2 melodic tracks)
// Link version 4 adds, per pattern, one of three encodings of chance + nudge,
// whichever is shortest:
//   0x00                     none set (1 byte)
//   0x01 n  then n x 2 bytes  sparse: [track<<4 | step] [chance | (nudge+3)<<2]
//   0x02 then 32 + 64 bytes   dense: chance 2 bits/step, nudge 4 bits/step (nudge+3)
// Most beats touch a handful of steps, so sparse wins: 5 tweaks = 12 bytes.

const bits2 = (rows) => {
  const out = [];
  for (let i = 0; i < 8; i++)
    for (let s = 0; s < STEPS; s += 4)
      out.push(rows[i][s] | (rows[i][s + 1] << 2) | (rows[i][s + 2] << 4) | (rows[i][s + 3] << 6));
  return out;
};

const nibbles = (rows, offset = 0) => {
  const out = [];
  for (const r of rows) for (let s = 0; s < STEPS; s += 2) out.push((r[s] + offset) | ((r[s + 1] + offset) << 4));
  return out;
};

export function packPattern(p, withMods) {
  const out = [...bits2(p.grid), ...nibbles(p.notes)];
  if (!withMods) return out;
  const list = [];
  for (let i = 0; i < 8; i++)
    for (let s = 0; s < STEPS; s++)
      if (p.chance[i][s] || p.nudge[i][s]) list.push((i << 4) | s, p.chance[i][s] | ((p.nudge[i][s] + NUDGE_MAX) << 2));
  if (!list.length) out.push(0);
  else if (list.length / 2 <= 48) out.push(1, list.length / 2, ...list);
  else out.push(2, ...bits2(p.chance), ...nibbles(p.nudge, NUDGE_MAX));
  return out;
}

/** Reads one pattern at offset k. Returns { pattern, k } or null if the bytes run out. */
export function unpackPattern(b, k, withMods) {
  const p = emptyPattern();
  const need = (n) => k + n <= b.length;
  const read2 = (rows) => {
    for (let i = 0; i < 8; i++)
      for (let s = 0; s < STEPS; s += 4) {
        const x = b[k++];
        for (let j = 0; j < 4; j++) rows[i][s + j] = (x >> (2 * j)) & 3;
      }
  };
  const readNibbles = (rows, offset, max) => {
    for (const r of rows)
      for (let s = 0; s < STEPS; s += 2) {
        const x = b[k++];
        r[s] = clamp((x & 15) - offset, -offset, max);
        r[s + 1] = clamp((x >> 4) - offset, -offset, max);
      }
  };
  if (!need(48)) return null;
  read2(p.grid);
  readNibbles(p.notes, 0, 7);
  if (!withMods) return { pattern: p, k };
  if (!need(1)) return null;
  const kind = b[k++];
  if (kind === 1) {
    if (!need(1)) return null;
    const n = b[k++];
    if (!need(2 * n)) return null;
    for (let e = 0; e < n; e++) {
      const at = b[k++];
      const v = b[k++];
      const i = (at >> 4) & 7;
      p.chance[i][at & 15] = v & 3;
      p.nudge[i][at & 15] = clamp(((v >> 2) & 7) - NUDGE_MAX, -NUDGE_MAX, NUDGE_MAX);
    }
  } else if (kind === 2) {
    if (!need(96)) return null;
    read2(p.chance);
    readNibbles(p.nudge, NUDGE_MAX, NUDGE_MAX);
  } else if (kind !== 0) return null;
  return { pattern: p, k };
}
