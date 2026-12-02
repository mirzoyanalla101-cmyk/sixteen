import { VERSION, PARAM_KEYS, PATTERNS, MAX_CHAIN, DELAY_DIVS, BPM, SWING, clamp } from './constants.js';
import { emptyPattern, isEmptyPattern } from './pattern.js';
import { unpackV1 } from './shareV1.js';
import { packPattern, unpackPattern } from './sharePattern.js';
import { toBase64Url, fromBase64Url } from './b64.js';

export { toBase64Url, fromBase64Url };

// Link versions (the first byte). Every older one still opens:
//   1 one pattern (shareV1.js) · 2 patterns, chain, echo · 3 + sample mask · 4 + chance/nudge
// The STATE version (constants.VERSION) is separate; samples never enter the state.
export const LINK_VERSION = 4;

// Header, packed by hand:
//   [0]  link version
//   [1]  bpm - 40         [2] swing %        [3] master (0..255)
//   [4]  flags: bit0 song mode · bits1-2 current pattern · bits3-4 delay division
//   [5]  pattern mask: bit p set = pattern p is included (empty ones are left out)
//   [6]  chain length - 1 (0..7)   [7..8] chain entries, 2 bits each (up to 8)
//   [9]  delay feedback   [10] delay tone
//   [11..50] 8 tracks x 5 knobs (vol, tone, decay, pan, echo), one byte each
//   [51] which tracks used a local sample (bit i = track i)          (from version 3)
// then each included pattern (sharePattern.js).
// A one-pattern beat with no chance/nudge: 101 bytes -> 'b' + 135 chars.
// Dusty (A + B, a few chance/nudge tweaks on each): 172 bytes -> 231 chars.
// Every field decodes into a bounded range: a corrupted link can't make a gain of 50.

const HEADER_V2 = 51;
const HEADER = 52;
const q8 = (x) => Math.round(clamp(Number(x) || 0, 0, 1) * 255);

export function pack(st, sampleMask = 0) {
  const included = st.patterns.map((p, i) => i === st.current || !isEmptyPattern(p));
  const chain = st.chain.slice(0, MAX_CHAIN);
  const bits = chain.reduce((acc, p, j) => acc | (p << (2 * j)), 0);
  const head = [
    LINK_VERSION,
    clamp(st.bpm, BPM.min, BPM.max) - 40,
    clamp(st.swing, SWING.min, SWING.max),
    q8(st.master),
    (st.song ? 1 : 0) | (st.current << 1) | (clamp(st.delay.div, 0, DELAY_DIVS.length - 1) << 3),
    included.reduce((m, on, i) => m | (on ? 1 << i : 0), 0),
    chain.length - 1,
    bits & 255,
    bits >> 8,
    q8(st.delay.feedback),
    q8(st.delay.tone),
  ];
  for (let i = 0; i < 8; i++) for (const p of PARAM_KEYS) head.push(q8(st.params[i][p]));
  head.push(sampleMask & 255);
  const body = st.patterns.flatMap((p, i) => (included[i] ? packPattern(p, true) : []));
  return new Uint8Array([...head, ...body]);
}

function unpackPacked(b, version) {
  const header = version >= 3 ? HEADER : HEADER_V2;
  if (b.length < header) return { error: 'damaged' };
  const st = { v: VERSION, kit: -1, params: [], patterns: [] };
  st.bpm = clamp(b[1] + 40, BPM.min, BPM.max);
  st.swing = clamp(b[2], SWING.min, SWING.max);
  st.master = b[3] / 255;
  st.song = !!(b[4] & 1);
  st.current = (b[4] >> 1) & 3;
  st.delay = { div: Math.min((b[4] >> 3) & 3, DELAY_DIVS.length - 1), feedback: b[9] / 255, tone: b[10] / 255 };
  const mask = b[5] & 15;
  const bits = b[7] | (b[8] << 8);
  st.chain = Array.from({ length: (b[6] & 7) + 1 }, (_, j) => (bits >> (2 * j)) & 3);
  let k = 11;
  for (let i = 0; i < 8; i++) {
    st.params[i] = {};
    for (const p of PARAM_KEYS) st.params[i][p] = b[k++] / 255;
  }
  const samples = version >= 3 ? b[k++] : 0;
  for (let idx = 0; idx < PATTERNS; idx++) {
    if (!(mask & (1 << idx))) {
      st.patterns.push(emptyPattern());
      continue;
    }
    const r = unpackPattern(b, k, version >= 4);
    if (!r) return { error: 'damaged' };
    st.patterns.push(r.pattern);
    k = r.k;
  }
  if (!mask || k !== b.length) return { error: 'damaged' }; // truncated or padded: refuse, don't guess
  return { state: st, samples };
}

/** Returns { state, samples } or { error: 'future' | 'damaged' }. Never throws. */
export function unpack(b) {
  if (!b || !b.length) return { error: 'damaged' };
  if (b[0] > LINK_VERSION) return { error: 'future' };
  if (b[0] === 1) return unpackV1(b);
  if (b[0] >= 2) return unpackPacked(b, b[0]);
  return { error: 'damaged' };
}

export const toCode = (st, sampleMask = 0) => 'b' + toBase64Url(pack(st, sampleMask));
export const fromCode = (code) => unpack(fromBase64Url(code.slice(1)));
export const naiveLength = (st) => toBase64Url(new TextEncoder().encode(JSON.stringify(st))).length;
