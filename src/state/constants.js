// Everything about the instrument that is fixed by decision (see DECISIONS.md 1.1-1.3).

export const STEPS = 16; // one bar of sixteenths, 4/4 only
export const VERSION = 3; // state format version (1 = one pattern, 2 = patterns/echo, 3 = + chance/nudge)

// Okabe-Ito based palette; every track also has a glyph so colour is never the only cue.
export const TRACKS = [
  { id: 'kick', name: 'Kick', glyph: '●', color: '#2b2824', text: '#fff' },
  { id: 'snare', name: 'Snare', glyph: '▲', color: '#D55E00', text: '#fff' },
  { id: 'chh', name: 'Closed hat', glyph: '■', color: '#E69F00', text: '#1f1d1a' },
  { id: 'ohh', name: 'Open hat', glyph: '□', color: '#C9B400', text: '#1f1d1a', stripe: true },
  { id: 'clap', name: 'Clap', glyph: '✱', color: '#CC79A7', text: '#1f1d1a' },
  { id: 'tom', name: 'Tom', glyph: '◆', color: '#009E73', text: '#fff' },
  { id: 'bass', name: 'Bass', glyph: '♩', color: '#0072B2', text: '#fff', mel: 0 },
  { id: 'lead', name: 'Lead', glyph: '♪', color: '#56B4E9', text: '#1f1d1a', mel: 1 },
];

export const PARAM_KEYS = ['vol', 'tone', 'decay', 'pan', 'send'];
export const PARAM_LABELS = { vol: 'Vol', tone: 'Tone', decay: 'Decay', pan: 'Pan', send: 'Echo' };

// Patterns and the song chain (DECISIONS.md 1.4, revisited).
export const PATTERNS = 4;
export const PATTERN_NAMES = ['A', 'B', 'C', 'D'];
export const MAX_CHAIN = 8;

// Delay: time is a musical division in sixteenth steps, so it follows the tempo.
export const DELAY_DIVS = [
  { name: '1/8', steps: 2 },
  { name: '1/8.', steps: 3 },
  { name: '1/4', steps: 4 },
];
export const MAX_FEEDBACK = 0.85; // a gain of 1.0 in the loop never decays; above 1 it grows until it clips

// A minor pentatonic over two octaves: eight notes, none of them wrong.
export const SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
export const NOTE_NAMES = ['A', 'C', 'D', 'E', 'G', 'A', 'C', 'D'];

// Velocity is 0 (off) or 1..3. Amplitudes are spaced roughly evenly in loudness.
export const AMP = [0, 0.32, 0.62, 1];
export const VEL_NAMES = ['off', 'soft', 'medium', 'hard'];

// Per-step chance (stretch goal 1): index 0..3 -> how often the step plays.
export const CHANCE = [1, 0.75, 0.5, 0.25];
export const CHANCE_NAMES = ['always', '75%', '50%', '25%'];
// Per-step nudge: -3..+3 eighths of a step (at 120 bpm one eighth of a step is 15.6 ms).
export const NUDGE_MAX = 3;
export const NUDGE_DIV = 8;

export const BPM = { min: 60, max: 180 };
export const SWING = { min: 50, max: 75 };

export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
