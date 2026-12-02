import { TRACKS, AMP, CHANCE, NUDGE_DIV } from '../state/constants.js';
import * as drums from './drums.js';
import * as melodic from './melodic.js';
import { buildDelay, applyDelay } from './delay.js';
import { getSample, playSample } from './samples.js';

const VOICES = { ...drums, ...melodic };

/**
 * The audio graph (AUDIO.md has the drawing):
 *   voice -> track gain -> panner -> master gain -> limiter -> destination
 *                      \-> echo send -> delay bus -> master       \-> analyser (live only)
 * Track, send, delay and master nodes live for the whole session. Voice nodes
 * are created per hit and disconnected when they end.
 */
export function buildGraph(ctx, { meter = false } = {}) {
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  // Not a true brickwall limiter, but with a high ratio and fast attack it
  // stops eight loud tracks from clipping without pumping at normal levels.
  limiter.threshold.value = -6;
  limiter.knee.value = 4;
  limiter.ratio.value = 14;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  master.connect(limiter).connect(ctx.destination);

  let analyser = null;
  if (meter) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    limiter.connect(analyser);
  }
  const echo = buildDelay(ctx, master);
  const tracks = TRACKS.map(() => {
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();
    const send = ctx.createGain(); // post-fader, post-pan send
    gain.connect(pan).connect(master);
    pan.connect(send).connect(echo.input);
    return { gain, pan, send };
  });
  // voiceState: things voices need to know about each other (the choke group).
  return { master, limiter, analyser, tracks, echo, voiceState: { openHat: null } };
}

/** Volume knob -> gain is squared: closer to how loudness is heard. */
const volGain = (v) => v * v * 1.4;

/** Push knob values into the graph. Live: short glide (no zipper noise). Offline: set at 0. */
export function applyParams(graph, st, ctx, immediate = false) {
  const set = (param, v) =>
    immediate ? param.setValueAtTime(v, 0) : param.setTargetAtTime(v, ctx.currentTime, 0.015);
  st.params.forEach((p, i) => {
    set(graph.tracks[i].gain.gain, volGain(p.vol));
    set(graph.tracks[i].pan.pan, (p.pan - 0.5) * 1.6);
    set(graph.tracks[i].send.gain, p.send * p.send);
  });
  set(graph.master.gain, st.master * st.master);
  applyDelay(graph.echo, st, ctx, immediate);
}

/**
 * Trigger every voice that is on at step s of pattern p. `t` is the step's
 * time on the grid (with swing); each voice adds its own nudge and rolls its
 * own chance. `rng` is Math.random live, and a seeded generator offline so an
 * export is repeatable. Never earlier than `earliest` (you can't book the past).
 */
export function playStep(ctx, graph, st, p, s, t, rng = Math.random, earliest = 0) {
  const pat = st.patterns[p];
  for (let i = 0; i < TRACKS.length; i++) playCell(ctx, graph, st, pat, i, s, t, rng, earliest);
}

export function playCell(ctx, graph, st, pat, i, s, t, rng = Math.random, earliest = 0) {
  const v = pat.grid[i][s];
  if (!v || rng() >= CHANCE[pat.chance[i][s]]) return;
  const at = t + (pat.nudge[i][s] * stepDuration(st.bpm)) / NUDGE_DIV;
  playVoice(ctx, graph, st, i, Math.max(at, earliest), AMP[v], pat.notes, s);
}

export function playVoice(ctx, graph, st, i, t, amp, notes, s = 0) {
  const tr = TRACKS[i];
  const note = tr.mel == null ? 0 : notes[tr.mel][s];
  const smp = getSample(i); // a loaded sample replaces the synth voice
  if (smp) playSample(ctx, graph.tracks[i].gain, t, amp, st.params[i], note, smp.buffer, tr.mel != null);
  else VOICES[tr.id](ctx, graph.tracks[i].gain, t, amp, st.params[i], note, graph.voiceState);
}

/** Swing: every second sixteenth is late. 50% = straight, 66.7% = triplet shuffle. */
export const swingOffset = (st, s, stepDur) => (s % 2 ? (st.swing / 50 - 1) * stepDur : 0);

export const stepDuration = (bpm) => 60 / bpm / 4;
