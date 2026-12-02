import { STEPS } from '../state/constants.js';
import { patternForBar } from '../state/pattern.js';

// Where the sequencer is: step within the bar, bar count since Play, and the
// pattern chosen for this bar. Shared by both clocks.
//
// The pattern for a bar is decided when its FIRST step is booked. With the
// look-ahead clock that is up to 300 ms before you hear it: switching pattern
// or editing the chain after that moment takes effect from the next bar.

export const newPosition = () => ({ step: 0, bar: 0, pattern: 0 });

/** Call before booking a step: picks the bar's pattern on step 0. Returns the pattern index. */
export function enterStep(pos, st) {
  if (pos.step === 0) pos.pattern = patternForBar(st, pos.bar);
  return pos.pattern;
}

export function advance(pos) {
  pos.step = (pos.step + 1) % STEPS;
  if (pos.step === 0) pos.bar++;
}

/**
 * Which step is audible now? Entries are { step, pattern, time } in booking order.
 * "Now" is the audio clock minus the output latency (time from render to speaker).
 */
export function audibleFrom(queue, ctx) {
  const now = ctx.currentTime - (ctx.outputLatency || 0);
  while (queue.length > 1 && queue[1].time <= now) queue.shift();
  const q = queue[0];
  return q && q.time <= now ? { step: q.step, pattern: q.pattern } : null;
}

/** Scheduling error bookkeeping, identical for both clocks so they can be compared. */
export function newStats(start, bpm) {
  return {
    start, bpm, n: 0, booked: 0,
    late: 0, worstLate: 0, minHeadroom: Infinity, maxDrift: 0,
    errCount: 0, errSum: 0, errMax: 0, errLast: 0, // |actual - ideal| in seconds
    prev: null, jitN: 0, jitSum: 0, jitMax: 0, // |actual gap - planned gap| between consecutive steps
  };
}

/**
 * Jitter: how uneven consecutive steps are. Independent of any slow drift
 * between the audio clock and the system clock, so it isolates timer wobble.
 */
export function recordGap(s, actual, plannedGap) {
  if (s.prev !== null) {
    const j = Math.abs(actual - s.prev - plannedGap);
    s.jitN++;
    s.jitSum += j;
    s.jitMax = Math.max(s.jitMax, j);
  }
  s.prev = actual;
}

export function recordError(s, err) {
  const e = Math.abs(err);
  s.errCount++;
  s.errSum += e;
  s.errMax = Math.max(s.errMax, e);
  s.errLast = err;
}
