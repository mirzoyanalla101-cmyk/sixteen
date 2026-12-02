import { useEffect, useState, useSyncExternalStore } from 'react';
import { store } from '../state/store.js';
import { engine, setClockMode } from '../audio/engine.js';
import { toCode, naiveLength } from '../state/share.js';
import { say } from '../state/status.js';

// The scheduler's report card, the 200 ms block test, and a switch to the
// setInterval clock so the difference can be heard and measured (AUDIO.md §1, §6).

const ms = (s) => `${(s * 1000).toFixed(2)} ms`;

function blockMainThread() {
  const t = performance.now();
  while (performance.now() - t < 200);
  say('Main thread blocked for 200 ms. Look-ahead clock: "Late events" should still be 0.');
}

function rows() {
  const c = engine.context;
  const k = engine.clock;
  const s = k.stats;
  const st = store.get();
  const mean = s && s.errCount ? s.errSum / s.errCount : 0;
  return [
    ['Audio context', c ? c.state : 'not started (waits for your first tap)'],
    ['Sample rate', c ? `${c.sampleRate} Hz` : '-'],
    ['Latency', c ? `base ${ms(c.baseLatency || 0)}, output ${ms(c.outputLatency || 0)}` : '-'],
    ['Clock', `${k.name}: ${k.describe}`],
    ['Steps played', s ? s.booked : '-'],
    ['Jitter (step to step)', s && s.jitN ? `mean ${ms(s.jitSum / s.jitN)}, worst ${ms(s.jitMax)}` : '-'],
    ['Error vs audio clock', s ? `mean ${ms(mean)}, worst ${ms(s.errMax)}, now ${ms(s.errLast)}` : '-'],
    ['Tightest headroom', s && s.minHeadroom < Infinity ? ms(s.minHeadroom) : '-'],
    ['Late events', s ? `${s.late}${s.late ? ` (worst ${ms(s.worstLate)})` : ''}` : '-'],
    ['Clock drift', s ? `${(s.maxDrift * 1e6).toFixed(3)} µs max` : '-'],
    ['Share link', `${toCode(st).length} chars packed, ${naiveLength(st)} as JSON + base64`],
  ];
}

export default function EnginePanel() {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  const mode = useSyncExternalStore(engine.subscribe, () => engine.clockMode);
  useEffect(() => {
    if (!open) return undefined;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [open]);

  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Engine</summary>
      {open && (
        <>
          <div className="group seg clock" role="radiogroup" aria-label="Clock">
            <button role="radio" aria-checked={mode === 'lookahead'} onClick={() => setClockMode('lookahead')}>
              Look-ahead clock
            </button>
            <button role="radio" aria-checked={mode === 'naive'} onClick={() => setClockMode('naive')}>
              setInterval (wrong on purpose)
            </button>
          </div>
          <dl>
            {rows().map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <button onClick={blockMainThread}>Block main thread 200 ms</button>
        </>
      )}
    </details>
  );
}
