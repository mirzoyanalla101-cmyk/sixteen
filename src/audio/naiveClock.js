import { stepDuration, playStep } from './graph.js';
import { newPosition, enterStep, advance, audibleFrom, newStats, recordError, recordGap } from './position.js';

// THE WRONG WAY, kept on purpose (brief 2.1). A setInterval at the step
// duration plays each step "now" when the timer fires. Switch to it in the
// Engine panel, listen for 30 s, 2 min, then hide the tab, and compare the
// error figures with the look-ahead clock.
//
// What goes wrong: setInterval only promises "not before". The callback waits
// for whatever the main thread is doing (rendering, GC, other tasks), so each
// step lands late by a different amount (jitter), and hidden tabs clamp the
// timer to about once a second. It also can't do swing: there is no timer for
// "a little later than the next tick", so swing is ignored in this mode.

export function createNaiveClock({ getContext, getGraph, getState }) {
  const E = { playing: false, pos: newPosition(), queue: [], stats: null, timer: null, dur: 0 };

  function tick() {
    if (!E.playing) return;
    const ctx = getContext();
    const st = getState();
    if (st.bpm !== E.stats.bpm) return restart(); // a new interval for the new tempo
    const now = ctx.currentTime;
    const s = E.stats;
    const ideal = s.start + s.n * E.dur;
    recordError(s, now - ideal);
    recordGap(s, now, E.dur);
    s.booked++;
    s.n++;
    const p = enterStep(E.pos, st);
    playStep(ctx, getGraph(), st, p, E.pos.step, now, Math.random, now);
    E.queue.push({ step: E.pos.step, pattern: p, time: now });
    if (E.queue.length > 64) E.queue.shift();
    advance(E.pos);
  }

  function begin() {
    const ctx = getContext();
    E.dur = stepDuration(getState().bpm);
    E.stats = newStats(ctx.currentTime, getState().bpm);
    tick();
    E.timer = setInterval(tick, E.dur * 1000);
  }

  function restart() {
    clearInterval(E.timer);
    begin();
  }

  return {
    name: 'setInterval',
    start() {
      E.playing = true;
      E.pos = newPosition();
      E.queue = [];
      begin();
    },
    stop() {
      E.playing = false;
      clearInterval(E.timer);
      E.queue = [];
    },
    patch() {}, // nothing is booked ahead, so nothing to patch
    audibleStep: () => (E.playing && getContext() ? audibleFrom(E.queue, getContext()) : null),
    setHidden() {},
    get playing() { return E.playing; },
    get stats() { return E.stats; },
    get queue() { return E.queue; },
    get describe() { return `setInterval every ${Math.round(E.dur * 1000) || '-'} ms, plays "now" (swing ignored)`; },
  };
}
