import { STEPS } from '../state/constants.js';
import { patternForBar } from '../state/pattern.js';
import { buildGraph, applyParams, playStep, swingOffset, stepDuration } from '../audio/graph.js';
import { echoTail } from '../audio/delay.js';

export const EXPORT_BARS = 4;
// The master limiter (a DynamicsCompressor) starts cold in a fresh offline context and
// squashes the first hit; rendering a short silent pre-roll and trimming it fixes that.
const PRE_ROLL = 0.25;
export const TAIL_SECONDS = 2; // minimum: let the last open hat / long kick ring out instead of cutting it

/** Bars to render: four bars of the loop, or one pass of the song (at least four bars). */
export function exportBars(st) {
  if (!st.song) return EXPORT_BARS;
  return Math.max(EXPORT_BARS, Math.ceil(EXPORT_BARS / st.chain.length) * st.chain.length);
}

/**
 * Render offline: same voices, same graph builder, a different context.
 * Faster than real time, can't glitch, and deterministic (seeded noise).
 * The tail grows to fit the echoes (up to 8 s). Pass a track index as `solo`
 * to export one track on its own.
 */
/** Small seeded PRNG (mulberry32): chance rolls are the same on every export of a beat. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export async function renderOffline(st, { sampleRate = 48000, solo = null, seed = 16 } = {}) {
  const rng = seeded(seed);
  const bars = exportBars(st);
  const dur = stepDuration(st.bpm);
  const tail = Math.max(TAIL_SECONDS, echoTail(st));
  const length = Math.ceil((dur * STEPS * bars + tail) * sampleRate);
  const pre = Math.round(PRE_ROLL * sampleRate);
  const ctx = new OfflineAudioContext(2, length + pre, sampleRate);
  const graph = buildGraph(ctx);
  const state = solo == null ? st : {
    ...st,
    patterns: st.patterns.map((p) => ({ ...p, grid: p.grid.map((r, i) => (i === solo ? r : r.map(() => 0))) })),
  };
  applyParams(graph, state, ctx, true);
  for (let n = 0; n < STEPS * bars; n++) {
    const s = n % STEPS;
    const p = patternForBar(state, Math.floor(n / STEPS));
    // +1 ms so the first attack ramp starts after t=0 exactly like live playback.
    playStep(ctx, graph, state, p, s, pre / sampleRate + 0.001 + n * dur + swingOffset(state, s, dur), rng);
  }
  const rendered = await ctx.startRendering();
  const buffer = new AudioBuffer({ length, sampleRate, numberOfChannels: 2 });
  for (let c = 0; c < 2; c++) buffer.copyToChannel(rendered.getChannelData(c).subarray(pre), c);
  return { buffer, bars, tail };
}
