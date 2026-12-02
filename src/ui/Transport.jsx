import { useSyncExternalStore } from 'react';
import { store, useInstrument } from '../state/store.js';
import { BPM, SWING } from '../state/constants.js';
import { setGlobal } from '../state/edit.js';
import { KITS, kitState } from '../state/kits.js';
import { engine, toggle } from '../audio/engine.js';
import { isRecording, setRecording, subscribeRecording } from '../audio/record.js';
import Knob, { pct } from './Knob.jsx';
import Meter from './Meter.jsx';

const usePlaying = () => useSyncExternalStore(engine.subscribe, () => engine.playing);
const useRecording = () => useSyncExternalStore(subscribeRecording, isRecording);

const bpmToKnob = (b) => (b - BPM.min) / (BPM.max - BPM.min);
const knobToBpm = (v) => Math.round(BPM.min + v * (BPM.max - BPM.min));
const swingToKnob = (s) => (s - SWING.min) / (SWING.max - SWING.min);
const knobToSwing = (v) => Math.round(SWING.min + v * (SWING.max - SWING.min));

export default function Transport() {
  const st = useInstrument();
  const playing = usePlaying();
  const rec = useRecording();
  const set = (key) => (v) => store.update((x) => setGlobal(x, key, v));

  return (
    <div className="top">
      <div className="brand">
        SIXTEEN<small>8 tracks · 16 steps · synthesised</small>
      </div>
      <button id="play" className={playing ? 'on' : ''} onClick={toggle} aria-label={playing ? 'Stop' : 'Play'}>
        {playing ? 'Stop' : 'Play'}
      </button>
      <button id="rec" aria-pressed={rec} title="Record pad hits (screen, keys 1-8, MIDI) into the grid while playing"
        onClick={() => { setRecording(!rec); if (!rec && !engine.playing) toggle(); }}>
        <span aria-hidden="true">●</span> Rec
      </button>
      <div className="group">
        <Knob label="Tempo" value={bpmToKnob(st.bpm)} defaultValue={bpmToKnob(112)}
          format={(v) => `${knobToBpm(v)} bpm`} onChange={(v) => set('bpm')(knobToBpm(v))} />
        <Knob label="Swing" value={swingToKnob(st.swing)} defaultValue={swingToKnob(54)}
          format={(v) => `${knobToSwing(v)}%`} onChange={(v) => set('swing')(knobToSwing(v))} />
        <Knob label="Master" value={st.master} defaultValue={0.8} format={pct} onChange={set('master')} />
      </div>
      <Meter />
      <div className="group kits" role="group" aria-label="Kits">
        {KITS.map((k, i) => (
          <button key={k.name} aria-pressed={st.kit === i} onClick={() => store.replace(kitState(i))}>
            {k.name}
          </button>
        ))}
      </div>
    </div>
  );
}
