import { STEPS, SCALE, TRACKS, NUDGE_DIV } from '../state/constants.js';
import { patternForBar } from '../state/pattern.js';

// A Standard MIDI File (format 0, one track) written by hand: what a producer
// wants in order to re-voice the loop with their own sounds.
//
//   "MThd" len=6  format=0  tracks=1  division=96 ticks per quarter note
//   "MTrk" len    events, each = delta-time (variable-length) + message
//
// Drums go on channel 10 (index 9) with General MIDI note numbers; Bass and
// Lead on channels 1 and 2 with their real pitches. Swing is baked into the
// tick positions, and so is each step's nudge (3 ticks per eighth of a step).
// Velocity levels become MIDI velocities 50 / 90 / 120. Chance can't be
// expressed in MIDI, so every step is written: the producer decides.

const PPQ = 96;
const TICKS_PER_STEP = PPQ / 4;
const GM_DRUM = { kick: 36, snare: 38, chh: 42, ohh: 46, clap: 39, tom: 45 };
const ROOT = { bass: 33, lead: 57 }; // A1, A3: the same roots the synth uses
const VELOCITY = [0, 50, 90, 120];

/** Variable-length quantity: 7 bits per byte, high bit set on all but the last. */
function vlq(n) {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
}

const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));

function noteEvents(st, bars) {
  const ev = [];
  const swingTicks = Math.round((st.swing / 50 - 1) * TICKS_PER_STEP);
  for (let n = 0; n < STEPS * bars; n++) {
    const s = n % STEPS;
    const pat = st.patterns[patternForBar(st, Math.floor(n / STEPS))];
    const tick = n * TICKS_PER_STEP + (s % 2 ? swingTicks : 0);
    TRACKS.forEach((t, i) => {
      const v = pat.grid[i][s];
      if (!v) return;
      const at = Math.max(0, tick + (pat.nudge[i][s] * TICKS_PER_STEP) / NUDGE_DIV);
      const drum = t.mel == null;
      const ch = drum ? 9 : t.mel;
      const note = drum ? GM_DRUM[t.id] : ROOT[t.id] + SCALE[pat.notes[t.mel][s]];
      const len = drum ? TICKS_PER_STEP / 2 : TICKS_PER_STEP - 2;
      ev.push({ tick: at, data: [0x90 | ch, note, VELOCITY[v]] });
      ev.push({ tick: at + len, data: [0x80 | ch, note, 0] });
    });
  }
  // Note-offs before note-ons at the same tick, so a repeated note retriggers cleanly.
  return ev.sort((a, b) => a.tick - b.tick || (a.data[0] & 0xf0) - (b.data[0] & 0xf0));
}

export function buildMidiFile(st, bars) {
  const usPerQuarter = Math.round(60_000_000 / st.bpm);
  const body = [
    0, 0xff, 0x03, 7, ...ascii('Sixteen'), // track name
    0, 0xff, 0x51, 3, (usPerQuarter >> 16) & 255, (usPerQuarter >> 8) & 255, usPerQuarter & 255, // tempo
    0, 0xff, 0x58, 4, 4, 2, 24, 8, // time signature 4/4
    0, 0xc0, 38, // channel 1: GM Synth Bass 1
    0, 0xc1, 81, // channel 2: GM Lead 2 (sawtooth)
  ];
  let last = 0;
  for (const e of noteEvents(st, bars)) {
    body.push(...vlq(e.tick - last), ...e.data);
    last = e.tick;
  }
  const end = bars * STEPS * TICKS_PER_STEP;
  body.push(...vlq(Math.max(0, end - last)), 0xff, 0x2f, 0); // end of track, at the bar line
  const header = [...ascii('MThd'), ...u32(6), 0, 0, 0, 1, (PPQ >> 8) & 255, PPQ & 255];
  return new Uint8Array([...header, ...ascii('MTrk'), ...u32(body.length), ...body]);
}
