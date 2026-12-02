// Shared building blocks for every voice. Nothing here touches a global
// AudioContext: the context is always passed in, so the same voices run in a
// live AudioContext and in an OfflineAudioContext (export).

/** -80 dB. exponentialRamp can't reach or leave 0 (log(0)), so we ramp to this. */
export const FLOOR = 0.0001;

/**
 * Attack/decay envelope on an AudioParam. Never jumps: a gain that steps from
 * 0 to 1 is a discontinuity in the waveform, which you hear as a click.
 * Returns the time the sound is silent, for scheduling stop().
 */
export function envelope(param, t, peak, attack, decay) {
  param.setValueAtTime(FLOOR, t);
  param.exponentialRampToValueAtTime(Math.max(peak, FLOOR * 2), t + attack);
  param.exponentialRampToValueAtTime(FLOOR, t + attack + decay);
  return t + attack + decay;
}

/**
 * Knob value 0..1 -> frequency on an exponential curve. A linear knob would
 * spend most of its travel in the top octaves, where little changes audibly.
 */
export const expMap = (v, lo, hi) => lo * Math.pow(hi / lo, v);

/** Disconnect a voice's nodes when its source ends: one-shot nodes, no leaks. */
export function releaseOnEnd(source, nodes) {
  source.onended = () => nodes.forEach((n) => n.disconnect());
}

export function filter(ctx, type, freq, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

// White noise: Web Audio has no noise node, so we fill a one-second buffer
// with random samples and loop it. The generator is seeded, so an offline
// render is bit-for-bit repeatable.
const noiseBuffers = new WeakMap();

function noiseBuffer(ctx) {
  let buf = noiseBuffers.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let x = 22222;
    for (let i = 0; i < d.length; i++) {
      x = (x * 1103515245 + 12345) >>> 0;
      d[i] = x / 2147483648 - 1;
    }
    noiseBuffers.set(ctx, buf);
  }
  return buf;
}

export function noise(ctx) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  return src;
}
