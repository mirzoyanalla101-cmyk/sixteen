import { useRef } from 'react';
import { TRACKS } from '../state/constants.js';
import { ensureAudio } from '../audio/engine.js';
import { loadSampleFile, clearSample } from '../audio/samples.js';
import { say } from '../state/status.js';
import { useSamples } from './useSamples.js';

/** "Load…" opens a file picker (the only way on a phone); "Synth" goes back to the built-in voice. */
export default function SampleButton({ index: i }) {
  const input = useRef(null);
  const sample = useSamples()(i);
  const name = TRACKS[i].name;

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // so picking the same file again still fires
    if (file) say(await loadSampleFile(ensureAudio(), i, file), false);
  }

  if (sample) {
    return (
      <button className="mini" aria-label={`${name}: back to the synth sound`} title={sample.name}
        onClick={() => { clearSample(i); say(`${name} is back to its synth sound.`); }}>
        Synth
      </button>
    );
  }
  return (
    <>
      <button className="mini" aria-label={`Load a sample into ${name}`} onClick={() => input.current?.click()}>
        Load…
      </button>
      <input ref={input} type="file" accept="audio/*" hidden onChange={pick} />
    </>
  );
}
