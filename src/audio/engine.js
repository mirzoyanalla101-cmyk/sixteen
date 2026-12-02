import { store } from '../state/store.js';
import { AMP } from '../state/constants.js';
import { cur } from '../state/pattern.js';
import { buildGraph, applyParams, playVoice } from './graph.js';
import { createScheduler } from './scheduler.js';
import { createNaiveClock } from './naiveClock.js';
import { setStep } from '../state/edit.js';
import { quantise, isRecording, setRecording } from './record.js';

// The one place that owns the live AudioContext. Everything else receives a
// context as an argument (that is what makes offline export possible).

let ctx = null;
let graph = null;
const listeners = new Set();
const notify = () => listeners.forEach((f) => f());

const deps = { getContext: () => ctx, getGraph: () => graph, getState: store.get };
const clocks = { lookahead: createScheduler(deps), naive: createNaiveClock(deps) };
let clock = clocks.lookahead;

/**
 * Autoplay rule: a context created or resumed outside a user gesture stays
 * 'suspended'. We create it on the very first pointerdown/keydown anywhere,
 * so it is already running by the time someone presses a pad or Play.
 */
export function ensureAudio() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctx({ latencyHint: 'interactive' });
    graph = buildGraph(ctx, { meter: true });
    applyParams(graph, store.get(), ctx, true);
    ctx.onstatechange = notify;
    store.subscribe(onStateChange);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}

let last = {};
let recordingWrite = false; // a recorded hit already sounded: don't let patch() play it twice
function onStateChange() {
  const st = store.get();
  if (st.patterns !== last.patterns) clock.patch(st, recordingWrite);
  if (st.params !== last.params || st.master !== last.master || st.delay !== last.delay || st.bpm !== last.bpm)
    applyParams(graph, st, ctx);
  last = st;
}

/** Play one track now (tap-to-sound). 5 ms ahead so the attack ramp isn't truncated. */
export function audition(i, s = null, velocity = null) {
  const c = ensureAudio();
  const st = store.get();
  const p = cur(st);
  const v = velocity ?? (s == null ? AMP[3] : AMP[p.grid[i][s] || 3]);
  playVoice(c, graph, st, i, c.currentTime + 0.005, v, p.notes, s ?? 0);
}

/**
 * A pad hit from any source (screen, keys, MIDI). Always plays now; with Rec
 * on and the loop running, it is also written to the nearest step.
 */
export function hit(i, amp = AMP[3]) {
  audition(i, null, amp);
  const r = quantise(clock, ctx, amp);
  if (!r) return;
  const old = store.get().patterns[r.pattern].grid[i][r.step];
  store.begin(); // keeps the whole take one undo step, even after a knob tweak mid-take
  recordingWrite = true;
  store.update((st) => setStep(st, i, r.step, Math.max(old, r.v), r.pattern));
  recordingWrite = false;
}

export function play() {
  ensureAudio();
  clock.start();
  notify();
}

export function stop() {
  setRecording(false);
  clock.stop();
  notify();
}

export const toggle = () => (clock.playing ? stop() : play());

/** 'lookahead' (the real engine) or 'naive' (setInterval, the mistake on purpose). */
export function setClockMode(mode) {
  const wasPlaying = clock.playing;
  if (wasPlaying) clock.stop();
  clock = clocks[mode] ?? clocks.lookahead;
  if (wasPlaying) clock.start();
  notify();
}

export const engine = {
  subscribe(f) {
    listeners.add(f);
    return () => listeners.delete(f);
  },
  get playing() { return clock.playing; },
  get context() { return ctx; },
  get analyser() { return graph?.analyser ?? null; },
  get clock() { return clock; },
  get clockMode() { return clock === clocks.naive ? 'naive' : 'lookahead'; },
  audibleStep: () => clock.audibleStep(),
};

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => clock.setHidden(document.hidden));
  document.addEventListener('pointerdown', ensureAudio, { capture: true, once: true });
  document.addEventListener('keydown', ensureAudio, { capture: true, once: true });
}
