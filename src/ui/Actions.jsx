import { useInstrument, store } from '../state/store.js';
import { clearGrid } from '../state/edit.js';
import { toCode } from '../state/share.js';
import { shorten } from '../state/shortlink.js';
import { say } from '../state/status.js';
import { engine } from '../audio/engine.js';
import { renderOffline, exportBars } from '../export/render.js';
import { connectMidi } from '../audio/midi.js';
import { sampleMask } from '../audio/samples.js';
import { TRACKS } from '../state/constants.js';
import { encodeWav } from '../export/wav.js';
import { saveWav, saveMidi, exportName } from '../export/download.js';
import { buildMidiFile } from '../export/midiFile.js';

const baseUrl = () => location.href.split('#')[0];

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function share() {
  const mask = sampleMask();
  const code = toCode(store.get(), mask);
  const full = `${baseUrl()}#${code}`;
  const id = await shorten(code); // null when the API is off, slow or absent
  const url = id ? `${baseUrl()}#s-${id}` : full;
  const ok = await copy(url);
  const what = id ? `short link (${id.length + 2} chars after the #)` : `link (${code.length} chars after the #)`;
  const smp = TRACKS.filter((_, i) => mask & (1 << i)).map((t) => t.name);
  const note = smp.length ? ` Your samples on ${smp.join(', ')} can't travel in a link: the other person hears the built-in sounds there and is told why.` : '';
  say((ok ? `Copied the ${what}.` : `Copy this link: ${url}`) + note);
}

async function exportAudio() {
  const st = store.get();
  const t0 = performance.now();
  const rate = engine.context?.sampleRate || 48000;
  const { buffer, bars, tail } = await renderOffline(st, { sampleRate: rate });
  const ms = Math.round(performance.now() - t0);
  try {
    const file = await saveWav(exportName(st), encodeWav(buffer));
    say(`Rendered ${bars} bars + ${tail.toFixed(1)} s tail in ${ms} ms: ${file}`);
  } catch (e) {
    say(e?.code === 'declined' ? 'Export cancelled.' : 'Saving files is not available here.', e?.code !== 'declined');
  }
}

async function exportMidi() {
  const st = store.get();
  try {
    const file = await saveMidi(exportName(st), buildMidiFile(st, exportBars(st)));
    say(`Saved ${file}: drums on channel 10 (General MIDI), bass and lead on channels 1 and 2.`);
  } catch (e) {
    say(e?.code === 'declined' ? 'Export cancelled.' : 'Saving files is not available here.', e?.code !== 'declined');
  }
}

export default function Actions() {
  const st = useInstrument(); // re-render so Undo/Redo enabled state stays current
  return (
    <div className="bottom">
      <button onClick={store.undo} disabled={!store.canUndo()}>Undo</button>
      <button onClick={store.redo} disabled={!store.canRedo()}>Redo</button>
      <button onClick={share}>Copy share link</button>
      <button onClick={exportAudio}>Export {exportBars(st)} bars</button>
      <button onClick={exportMidi}>Export MIDI</button>
      <button onClick={() => store.commit(clearGrid)}>Clear</button>
      <button onClick={() => connectMidi(say)}>Connect MIDI</button>
    </div>
  );
}
