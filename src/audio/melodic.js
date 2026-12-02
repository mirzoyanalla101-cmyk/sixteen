import { envelope, expMap, releaseOnEnd, filter } from './envelope.js';
import { SCALE } from '../state/constants.js';

const freqOf = (root, note) => root * 2 ** (SCALE[note] / 12);

/** Saw through a resonant low-pass whose cutoff drops after the attack. */
export function bass(ctx, out, t, a, p, note) {
  const osc = ctx.createOscillator();
  const lp = filter(ctx, 'lowpass', 200, 5);
  const g = ctx.createGain();
  const cutoff = expMap(p.tone, 120, 2400);
  osc.type = 'sawtooth';
  osc.frequency.value = freqOf(55, note); // A1
  osc.connect(lp).connect(g).connect(out);
  lp.frequency.setValueAtTime(cutoff * 3, t);
  lp.frequency.exponentialRampToValueAtTime(cutoff, t + 0.12);
  const end = envelope(g.gain, t, a * 0.6, 0.004, 0.1 + p.decay * 0.6);
  osc.start(t);
  osc.stop(end + 0.02);
  releaseOnEnd(osc, [osc, lp, g]);
}

/** Two detuned saws for width, same filter idea, an octave and a bit higher. */
export function lead(ctx, out, t, a, p, note) {
  const lp = filter(ctx, 'lowpass', 500, 4);
  const g = ctx.createGain();
  const cutoff = expMap(p.tone, 400, 7000);
  lp.connect(g).connect(out);
  const oscs = [-7, 7].map((cents) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freqOf(220, note); // A3
    o.detune.value = cents;
    o.connect(lp);
    return o;
  });
  lp.frequency.setValueAtTime(cutoff * 2, t);
  lp.frequency.exponentialRampToValueAtTime(cutoff, t + 0.15);
  const end = envelope(g.gain, t, a * 0.32, 0.006, 0.08 + p.decay * 0.7);
  oscs.forEach((o) => {
    o.start(t);
    o.stop(end + 0.02);
  });
  releaseOnEnd(oscs[0], [...oscs, lp, g]);
}
