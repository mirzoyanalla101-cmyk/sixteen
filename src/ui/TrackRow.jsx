import { memo, useState } from 'react';
import { TRACKS, STEPS, NOTE_NAMES, VEL_NAMES, CHANCE_NAMES, NUDGE_DIV } from '../state/constants.js';
import { hit, ensureAudio } from '../audio/engine.js';
import { loadSampleFile } from '../audio/samples.js';
import { say } from '../state/status.js';
import { useSamples } from './useSamples.js';
import TrackKnobs from './TrackKnobs.jsx';
import { cur } from '../state/pattern.js';

const FILL = [0, 0.38, 0.68, 1]; // velocity shown as fill height: legible without colour

/** What the small label on a lit step shows, depending on the edit mode. */
function label(mode, mel, note, chance, nudge) {
  if (mode === 'chance') return chance ? CHANCE_NAMES[chance].replace('%', '') : '';
  if (mode === 'nudge') return nudge ? (nudge > 0 ? `+${nudge}` : `${nudge}`) : '';
  return mel ? NOTE_NAMES[note] : '';
}

function Cell({ i, s, v, note, chance, nudge, mode, focusable }) {
  const t = TRACKS[i];
  const mel = t.mel != null;
  let state = v ? (mel ? `on, note ${NOTE_NAMES[note]}` : `on, velocity ${VEL_NAMES[v]}`) : 'off';
  if (v && chance) state += `, plays ${CHANCE_NAMES[chance]} of the time`;
  if (v && nudge) state += `, ${Math.abs(nudge)}/${NUDGE_DIV} step ${nudge > 0 ? 'late' : 'early'}`;
  const cls = ['cell', v && 'on', v && chance && 'maybe', v && nudge > 0 && 'late', v && nudge < 0 && 'early'];
  return (
    <div
      className={cls.filter(Boolean).join(' ')}
      role="gridcell"
      aria-label={`${t.name} step ${s + 1}, ${state}`}
      tabIndex={focusable ? 0 : -1}
      data-t={i}
      data-s={s}
      style={{ '--f': v ? (mel && mode === 'value' ? 1 : FILL[v]) : 0 }}
    >
      <span aria-hidden="true">{v ? label(mode, mel, note, chance, nudge) : ''}</span>
    </div>
  );
}

function TrackRow({ index: i, st, cursor, selected, onSelect, mode }) {
  const t = TRACKS[i];
  const pat = cur(st);
  const row = pat.grid[i];
  const notes = t.mel != null ? pat.notes[t.mel] : null;

  const sample = useSamples()(i);
  const [over, setOver] = useState(false);
  const press = () => {
    hit(i);
    onSelect(i);
  };
  // Drag an audio file onto the row to load it as this track's sample.
  const drop = {
    onDragOver: (e) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: async (e) => {
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) say(await loadSampleFile(ensureAudio(), i, file));
    },
  };
  const cls = ['row', t.stripe && 'stripe', over && 'drop'].filter(Boolean).join(' ');

  return (
    <div className={cls} role="row" style={{ '--c': t.color, '--tx': t.text }} {...drop}>
      <button
        className={selected ? 'pad sel' : 'pad'}
        aria-label={`Play ${t.name}${sample ? ` (sample ${sample.name})` : ''}`}
        title={sample ? sample.name : undefined}
        onPointerDown={press} /* pointerdown, not click: ~100 ms sooner on touch */
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            press();
          }
        }}
      >
        <b aria-hidden="true">{t.glyph}</b>
        <span className={sample ? "nm s" : "nm"}>{sample ? sample.name : t.name}</span>
        {sample && <i className="smp" aria-hidden="true">sample</i>}
      </button>
      <div className="steps">
        {Array.from({ length: STEPS }, (_, s) => (
          <Cell key={s} i={i} s={s} v={row[s]} note={notes?.[s]} chance={pat.chance[i][s]} nudge={pat.nudge[i][s]}
            mode={mode} focusable={cursor.i === i && cursor.s === s} />
        ))}
      </div>
      <div className="ctl">
        <TrackKnobs index={i} params={st.params[i]} />
      </div>
    </div>
  );
}

export default memo(TrackRow);
