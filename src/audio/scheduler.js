import { playStep, playCell, swingOffset, stepDuration } from './graph.js';
import { createTicker } from './ticker.js';
import { newPosition, enterStep, advance, audibleFrom, newStats, recordError, recordGap } from './position.js';

// The look-ahead scheduler (AUDIO.md explains the two numbers).
// The AUDIO clock decides when a sound happens. The main thread only wakes up
// every TICK_MS and books every step that falls inside the next LOOKAHEAD
// seconds at an exact ctx.currentTime.

export const TICK_MS = 25;
export const LOOKAHEAD = 0.3; // > the 200 ms stall we promise to survive + one tick
const HIDDEN_LOOKAHEAD = 1.0; // insurance if a hidden tab still throttles us
const START_DELAY = 0.06;

export function createScheduler({ getContext, getGraph, getState }) {
  const E = {
    playing: false,
    pos: newPosition(),
    next: 0, // audio time of the next un-swung step
    lookahead: LOOKAHEAD,
    queue: [], // [{ step, pattern, time, grid }] booked; feeds the playhead
    stats: null,
  };
  const ticker = createTicker(tick);

  function tick() {
    if (!E.playing) return;
    const ctx = getContext();
    const st = getState();
    const dur = stepDuration(st.bpm);
    const s = E.stats;
    // Tempo changed? Restart the drift reference (only meaningful at constant tempo).
    if (st.bpm !== s.bpm) Object.assign(s, { bpm: st.bpm, start: E.next, n: 0 });
    while (E.next < ctx.currentTime + E.lookahead) {
      const p = enterStep(E.pos, st);
      const step = E.pos.step;
      const time = E.next + swingOffset(st, step, dur);
      const headroom = time - ctx.currentTime;
      s.booked++;
      s.minHeadroom = Math.min(s.minHeadroom, headroom);
      if (headroom < 0) {
        s.late++;
        s.worstLate = Math.max(s.worstLate, -headroom);
      }
      recordError(s, Math.max(0, -headroom)); // booked on time = starts exactly on its sample
      recordGap(s, Math.max(time, ctx.currentTime) - (time - E.next), dur); // un-swung, so gaps compare
      // Drift: accumulated float error of next += dur versus the ideal start + n*dur.
      s.maxDrift = Math.max(s.maxDrift, Math.abs(E.next - (s.start + s.n * dur)));
      s.n++;
      playStep(ctx, getGraph(), st, p, step, time, Math.random, ctx.currentTime);
      E.queue.push({ step, pattern: p, time, grid: st.patterns[p].grid });
      if (E.queue.length > 64) E.queue.shift();
      // Tempo changes apply from here on; steps already booked keep the old spacing.
      E.next += dur;
      advance(E.pos);
    }
  }

  function start() {
    const ctx = getContext();
    E.playing = true;
    E.pos = newPosition();
    E.next = ctx.currentTime + START_DELAY;
    E.queue = [];
    E.stats = newStats(E.next, getState().bpm);
    tick();
    E.stats.minHeadroom = Infinity; // the first window is booked at start: not a measure of stress
    ticker.start(TICK_MS);
  }

  function stop() {
    E.playing = false;
    ticker.stop();
    E.queue = [];
  }

  /**
   * A step switched ON inside the window we already booked would otherwise
   * wait a whole loop. Book just the new voices, at the time already planned.
   * (Switching a booked step OFF can't un-book it: it plays once more.)
   */
  function patch(st, silent = false) {
    const ctx = getContext();
    if (!E.playing || !ctx) return;
    for (const q of E.queue) {
      const grid = st.patterns[q.pattern].grid;
      if (q.time <= ctx.currentTime + 0.005 || q.grid === grid) continue;
      for (let i = 0; i < grid.length && !silent; i++)
        if (grid[i][q.step] && !q.grid[i][q.step])
          playCell(ctx, getGraph(), st, st.patterns[q.pattern], i, q.step, q.time, Math.random, ctx.currentTime + 0.005);
      q.grid = grid;
    }
  }

  return {
    name: 'look-ahead',
    start, stop, patch,
    audibleStep: () => (E.playing && getContext() ? audibleFrom(E.queue, getContext()) : null),
    setHidden: (hidden) => (E.lookahead = hidden ? HIDDEN_LOOKAHEAD : LOOKAHEAD),
    get playing() { return E.playing; },
    get stats() { return E.stats; },
    get queue() { return E.queue; },
    get describe() { return `wakes every ${TICK_MS} ms (${ticker.kind}), books ${Math.round(E.lookahead * 1000)} ms ahead`; },
  };
}
