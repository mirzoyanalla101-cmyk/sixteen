import { store } from '../state/store.js';
import { stepDuration } from './graph.js';

// Live recording (stretch goal 4): with Rec on and the loop playing, every pad
// hit (screen, keys 1-8, MIDI) is quantised to the nearest sixteenth and
// written into the pattern that is sounding at that moment.
//
// "When" is judged on the audio clock as heard: ctx.currentTime minus the
// output latency, because you play along with what reaches your ears, not
// with what the sound card is rendering. A take is one undo step.

let recording = false;
const subs = new Set();
const notify = () => subs.forEach((f) => f());

export const isRecording = () => recording;
export const subscribeRecording = (f) => (subs.add(f), () => subs.delete(f));

export function setRecording(on) {
  if (on === recording) return;
  recording = on;
  if (on) store.begin();
  else store.end();
  notify();
}

/** Velocity level 1..3 from a 0..1 hit strength. */
const level = (amp) => (amp > 0.8 ? 3 : amp > 0.45 ? 2 : 1);

/**
 * Where does a hit right now belong? Searches the steps the clock has booked
 * (the last few heard and the next ~300 ms) for the one nearest in time.
 * Returns { pattern, step, v } or null if nothing is close enough (> 3/4 step away).
 */
export function quantise(clock, ctx, amp) {
  if (!recording || !clock.playing || !ctx) return null;
  const now = ctx.currentTime - (ctx.outputLatency || 0);
  const dur = stepDuration(store.get().bpm);
  let best = null;
  for (const q of clock.queue) {
    const d = Math.abs(q.time - now);
    if (!best || d < best.d) best = { q, d };
  }
  if (!best || best.d > dur * 0.75) return null;
  return { pattern: best.q.pattern, step: best.q.step, v: level(amp) };
}
