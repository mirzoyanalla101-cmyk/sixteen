import { VERSION, PATTERNS } from './constants.js';
import { emptyPattern, withMods } from './pattern.js';

// Each kit is a pattern plus a sound (per-track [vol, tone, decay, pan, echo send]) and a delay setting.
// Pattern strings: '.' off, '1'-'3' velocity. Note strings: scale index per step.
export const KITS = [
  {
    name: 'Dusty', bpm: 90, swing: 60,
    pattern: ['3......2..3.....', '....3.......3...', '2.1.2.1.2.1.2.12', '..............2.',
      '............1...', '................', '3......2..3.....', '................'],
    notes: ['0000000000300000', '0000000000000000'],
    params: [[0.85, 0.35, 0.55, 0.5, 0],
      [0.7, 0.4, 0.5, 0.5, 0.15],
      [0.5, 0.35, 0.3, 0.6, 0],
      [0.45, 0.4, 0.5, 0.4, 0.25],
      [0.55, 0.5, 0.5, 0.5, 0.2],
      [0.6, 0.4, 0.5, 0.4, 0.1],
      [0.7, 0.25, 0.45, 0.5, 0],
      [0.5, 0.5, 0.5, 0.6, 0.3]],
    delay: { div: 1, feedback: 0.35, tone: 0.35 },
    // a little human feel: hats that sometimes skip, a snare that sits a touch late
    chance: { 2: { 13: 2, 15: 1 }, 3: { 14: 1 } },
    nudge: { 1: { 4: 1, 12: 1 } },
  },
  {
    name: 'House', bpm: 124, swing: 52,
    pattern: ['3...3...3...3...', '................', '1...1...1...1...', '..2...2...2...2.',
      '....3.......3...', '................', '..3...3...3...3.', '................'],
    notes: ['0030003000200040', '0000000000000000'],
    params: [[0.85, 0.45, 0.45, 0.5, 0],
      [0.6, 0.5, 0.5, 0.5, 0],
      [0.45, 0.6, 0.2, 0.4, 0],
      [0.5, 0.6, 0.45, 0.6, 0.2],
      [0.65, 0.55, 0.5, 0.5, 0.3],
      [0.6, 0.5, 0.5, 0.5, 0],
      [0.65, 0.35, 0.35, 0.5, 0],
      [0.5, 0.5, 0.5, 0.5, 0.3]],
    delay: { div: 1, feedback: 0.4, tone: 0.55 }
  },
  {
    name: 'Electro', bpm: 118, swing: 50,
    pattern: ['3......3..3.....', '....3.......3...', '3121312131213121', '................',
      '....2.......2...', '..............22', '3..3..3.3..3..3.', '3.....2.....3...'],
    notes: ['0000005030000070', '4000003000006000'],
    params: [[0.85, 0.6, 0.6, 0.5, 0],
      [0.65, 0.6, 0.45, 0.5, 0.1],
      [0.4, 0.7, 0.15, 0.55, 0],
      [0.4, 0.5, 0.5, 0.5, 0],
      [0.5, 0.6, 0.4, 0.45, 0.25],
      [0.6, 0.6, 0.45, 0.3, 0.35],
      [0.6, 0.45, 0.4, 0.5, 0],
      [0.42, 0.55, 0.35, 0.65, 0.45]],
    delay: { div: 0, feedback: 0.45, tone: 0.6 }
  },
  {
    name: 'Toy', bpm: 84, swing: 62,
    pattern: ['3.....2...3.....', '....2.......2..1', '1.1.1.1.1.1.1.1.', '................',
      '................', '.........2......', '3.........2.....', '2..2..2...2.2...'],
    notes: ['0000000000200000', '7005004000203000'],
    params: [[0.75, 0.25, 0.4, 0.5, 0],
      [0.55, 0.3, 0.35, 0.5, 0],
      [0.4, 0.3, 0.25, 0.6, 0],
      [0.4, 0.3, 0.4, 0.4, 0],
      [0.5, 0.4, 0.4, 0.5, 0],
      [0.6, 0.7, 0.4, 0.35, 0.3],
      [0.6, 0.2, 0.6, 0.5, 0],
      [0.5, 0.3, 0.55, 0.65, 0.4]],
    delay: { div: 2, feedback: 0.3, tone: 0.4 }
  },
];

const steps = (s) => [...s].map((c) => (c === '.' ? 0 : Number(c)));

/** Pattern B of every kit: pattern A with a fill in the last beat (snare roll, tom). */
function fill(p) {
  const grid = p.grid.map((r) => [...r]);
  [12, 13, 14, 15].forEach((s, k) => (grid[1][s] = k + 1 > 3 ? 3 : k + 1));
  grid[5][14] = 2;
  grid[5][15] = 3;
  grid[3][14] = 0;
  return { ...p, grid, notes: p.notes.map((r) => [...r]) };
}

export function kitState(index) {
  const k = KITS[index];
  const a = withMods({ grid: k.pattern.map(steps), notes: k.notes.map((s) => [...s].map(Number)) });
  // sparse per-step extras: { track: { step: value } }
  for (const [key, table] of [['chance', k.chance], ['nudge', k.nudge]])
    for (const [i, steps2] of Object.entries(table || {}))
      for (const [s, v] of Object.entries(steps2)) a[key][i][s] = v;
  const patterns = [a, fill(a)];
  while (patterns.length < PATTERNS) patterns.push(emptyPattern());
  return {
    v: VERSION,
    kit: index,
    bpm: k.bpm,
    swing: k.swing,
    master: 0.8,
    patterns,
    current: 0,
    song: false,
    chain: [0, 0, 0, 1],
    params: k.params.map(([vol, tone, decay, pan, send]) => ({ vol, tone, decay, pan, send })),
    delay: { ...k.delay },
  };
}
