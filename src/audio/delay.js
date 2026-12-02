import { DELAY_DIVS, MAX_FEEDBACK } from '../state/constants.js';
import { expMap } from './envelope.js';

// A tempo-synced echo on a send bus:
//
//   track sends ─> input ─> delay ─> tone (low-pass) ─┬─> wet ─> master
//                             ^                       │
//                             └──── feedback gain <───┘
//
// A loop in the graph is legal only through a DelayNode, which is why the
// delay sits inside it. Each trip round the loop multiplies the signal by the
// feedback gain: at 0.5 each echo is 6 dB quieter; at 1.0 it never decays (an
// endless wall of sound); above 1.0 it grows every repeat until it clips. So
// the knob's 0..1 maps to 0..MAX_FEEDBACK and can never reach 1, and the
// low-pass in the loop takes a little more off the top on every repeat.

export function buildDelay(ctx, destination) {
  const input = ctx.createGain();
  const delay = ctx.createDelay(2.0);
  const tone = ctx.createBiquadFilter();
  const feedback = ctx.createGain();
  const wet = ctx.createGain();
  tone.type = 'lowpass';
  tone.Q.value = -3.01; // low-pass Q is in dB here: -3 dB = Butterworth, no resonant peak above 1x
  wet.gain.value = 0.8;
  input.connect(delay);
  delay.connect(tone);
  tone.connect(feedback).connect(delay);
  tone.connect(wet).connect(destination);
  return { input, delay, tone, feedback };
}

export const feedbackGain = (knob) => Math.min(MAX_FEEDBACK, Math.max(0, knob) * MAX_FEEDBACK);
export const delaySeconds = (st) => DELAY_DIVS[st.delay.div].steps * (60 / st.bpm / 4);

/** Push delay settings into the graph (same live/offline split as applyParams). */
export function applyDelay(bus, st, ctx, immediate) {
  const set = (param, v) =>
    immediate ? param.setValueAtTime(v, 0) : param.setTargetAtTime(v, ctx.currentTime, 0.05);
  set(bus.delay.delayTime, delaySeconds(st));
  set(bus.feedback.gain, feedbackGain(st.delay.feedback));
  set(bus.tone.frequency, expMap(st.delay.tone, 800, 12000));
}

/** How long the echoes take to fall 60 dB: used to size the export's tail. */
export function echoTail(st) {
  const fb = feedbackGain(st.delay.feedback);
  const anySend = st.params.some((p) => p.send > 0.01);
  if (!anySend || fb < 0.01) return 0;
  const repeats = Math.ceil(Math.log(0.001) / Math.log(fb));
  return Math.min(8, repeats * delaySeconds(st));
}
