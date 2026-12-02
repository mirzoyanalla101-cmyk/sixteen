import { store } from '../state/store.js';
import { TRACKS, PARAM_KEYS, PARAM_LABELS } from '../state/constants.js';
import { setParam, mutate } from '../state/edit.js';
import Knob, { pct, panText } from './Knob.jsx';
import SampleButton from './SampleButton.jsx';

/** Vol / Tone / Decay / Pan / Echo + Vary + Load (sample) for one track. Used in each row (desk) and in the phone panel. */
export default function TrackKnobs({ index: i, params }) {
  const name = TRACKS[i].name;
  return (
    <>
      {PARAM_KEYS.map((key) => (
        <Knob
          key={key}
          label={PARAM_LABELS[key]}
          ariaLabel={`${name} ${PARAM_LABELS[key]}`}
          value={params[key]}
          defaultValue={0.5}
          format={key === 'pan' ? panText : pct}
          onChange={(v) => store.update((st) => setParam(st, i, key, v))}
        />
      ))}
      <span className="minis">
        <button className="mini" aria-label={`Randomise ${name}`} onClick={() => store.commit((st) => mutate(st, i))}>
          Vary
        </button>
        <SampleButton index={i} />
      </span>
    </>
  );
}
