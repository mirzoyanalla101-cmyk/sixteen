import { envelope, expMap, releaseOnEnd, filter, noise } from './envelope.js';

// Drum voices. Signature: (ctx, out, time, amp, params, note, voiceState).
// params.tone and params.decay are 0..1 knob values.

export function kick(ctx, out, t, a, p) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  // The kick is a sine whose pitch falls fast: the drop is the "thump".
  osc.frequency.setValueAtTime(expMap(p.tone, 90, 320), t);
  osc.frequency.exponentialRampToValueAtTime(expMap(p.tone, 38, 62), t + 0.05 + p.decay * 0.05);
  osc.connect(g).connect(out);
  const end = envelope(g.gain, t, a, 0.002, 0.12 + p.decay * 0.9);
  osc.start(t);
  osc.stop(end + 0.02);
  releaseOnEnd(osc, [osc, g]);
}

export function snare(ctx, out, t, a, p) {
  // Tuned body (triangle) + bright filtered noise (the wires).
  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(expMap(p.tone, 150, 320), t);
  body.connect(bodyGain).connect(out);
  envelope(bodyGain.gain, t, a * 0.7, 0.001, 0.09);
  body.start(t);
  body.stop(t + 0.12);
  releaseOnEnd(body, [body, bodyGain]);

  const n = noise(ctx);
  const hp = filter(ctx, 'highpass', expMap(p.tone, 700, 4000));
  const ng = ctx.createGain();
  n.connect(hp).connect(ng).connect(out);
  const end = envelope(ng.gain, t, a * 0.55, 0.001, 0.07 + p.decay * 0.35);
  n.start(t);
  n.stop(end + 0.02);
  releaseOnEnd(n, [n, hp, ng]);
}

function hat(ctx, out, t, a, p, open, vs) {
  const n = noise(ctx);
  const hp = filter(ctx, 'highpass', expMap(p.tone, 5000, 11000));
  const peak = filter(ctx, 'peaking', expMap(p.tone, 8000, 13000), 1);
  peak.gain.value = 6;
  const g = ctx.createGain();
  const choke = ctx.createGain(); // separate gain so a choke never fights the envelope
  n.connect(hp).connect(peak).connect(g).connect(choke).connect(out);
  const decay = open ? 0.18 + p.decay * 0.9 : 0.02 + p.decay * 0.1;
  const end = envelope(g.gain, t, a * 0.5, 0.001, decay);
  n.start(t);
  n.stop(end + 0.02);
  releaseOnEnd(n, [n, hp, peak, g, choke]);
  // Choke group: any hat cuts an open hat that is still ringing (fast fade, no click).
  if (vs.openHat && vs.openHat.end > t) vs.openHat.choke.gain.setTargetAtTime(0, t, 0.006);
  if (open) vs.openHat = { choke, end };
}

export const chh = (ctx, out, t, a, p, note, vs) => hat(ctx, out, t, a, p, false, vs);
export const ohh = (ctx, out, t, a, p, note, vs) => hat(ctx, out, t, a, p, true, vs);

export function clap(ctx, out, t, a, p) {
  const n = noise(ctx);
  const bp = filter(ctx, 'bandpass', expMap(p.tone, 700, 2400), 1.4);
  const g = ctx.createGain();
  n.connect(bp).connect(g).connect(out);
  const G = g.gain;
  // Three quick bursts (several hands), then the tail. Ramps only, no jumps.
  G.setValueAtTime(0.0001, t);
  for (let i = 0; i < 3; i++) {
    const ti = t + i * 0.011;
    G.linearRampToValueAtTime(a * 0.8, ti + 0.001);
    G.exponentialRampToValueAtTime(a * 0.15, ti + 0.01);
  }
  G.linearRampToValueAtTime(a * 0.8, t + 0.035);
  const end = t + 0.035 + 0.08 + p.decay * 0.35;
  G.exponentialRampToValueAtTime(0.0001, end);
  n.start(t);
  n.stop(end + 0.02);
  releaseOnEnd(n, [n, bp, g]);
}

export function tom(ctx, out, t, a, p) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const f = expMap(p.tone, 80, 260);
  osc.frequency.setValueAtTime(f * 1.6, t);
  osc.frequency.exponentialRampToValueAtTime(f, t + 0.1);
  osc.connect(g).connect(out);
  const end = envelope(g.gain, t, a * 0.85, 0.002, 0.12 + p.decay * 0.6);
  osc.start(t);
  osc.stop(end + 0.02);
  releaseOnEnd(osc, [osc, g]);
}
