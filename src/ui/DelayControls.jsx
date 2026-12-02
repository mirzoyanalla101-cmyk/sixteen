import { store, useInstrument } from '../state/store.js';
import { DELAY_DIVS, MAX_FEEDBACK } from '../state/constants.js';
import { setDelay } from '../state/edit.js';
import Knob, { pct } from './Knob.jsx';

/** The echo bus: time (a note division, follows the tempo), feedback (capped), tone. */
export default function DelayControls() {
  const st = useInstrument();
  const set = (key) => (v) => store.update((x) => setDelay(x, key, v));
  return (
    <div className="group echo" role="group" aria-label="Echo">
      <span className="echo-lab">Echo</span>
      <div className="group seg" role="radiogroup" aria-label="Echo time">
        {DELAY_DIVS.map((d, k) => (
          <button
            key={d.name}
            role="radio"
            aria-checked={st.delay.div === k}
            onClick={() => store.commit((x) => setDelay(x, 'div', k))}
          >
            {d.name}
          </button>
        ))}
      </div>
      <Knob label="Repeats" ariaLabel="Echo feedback" value={st.delay.feedback} defaultValue={0.35}
        format={(v) => `${Math.round(v * MAX_FEEDBACK * 100)}% back`} onChange={set('feedback')} />
      <Knob label="Tone" ariaLabel="Echo tone" value={st.delay.tone} defaultValue={0.5}
        format={pct} onChange={set('tone')} />
    </div>
  );
}
