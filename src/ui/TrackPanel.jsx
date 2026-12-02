import { useInstrument } from '../state/store.js';
import { TRACKS } from '../state/constants.js';
import TrackKnobs from './TrackKnobs.jsx';

/** Phone only (CSS hides it on wider screens): the knobs of the selected track. */
export default function TrackPanel({ selected }) {
  const st = useInstrument();
  const t = TRACKS[selected];
  return (
    <div className="panel" aria-label={`${t.name} sound`}>
      <strong style={{ color: t.color }}>{t.name}</strong>
      <TrackKnobs index={selected} params={st.params[selected]} />
    </div>
  );
}
