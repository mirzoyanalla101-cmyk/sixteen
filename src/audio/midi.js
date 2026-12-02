import { store } from '../state/store.js';
import { setParam, setGlobal } from '../state/edit.js';
import { hit, toggle } from './engine.js';

// MIDI in (Web MIDI API). Asked for only when the person presses "Connect MIDI":
// the browser shows a permission prompt, and in browsers without Web MIDI
// (Safari, Firefox without the add-on, sandboxed frames) we say so and stop.
//
// Notes (any channel) play the voices: General MIDI drum numbers, plus a block
// of eight consecutive pads from C2 (36..43) on controllers that don't send GM.
// Controllers: CC 70-77 = volume of tracks 1-8 (the default knob bank on many
// small controllers), CC 7 = master volume. MIDI Start/Stop toggles playback.

const GM = { 35: 0, 36: 0, 38: 1, 40: 1, 42: 2, 44: 2, 46: 3, 39: 4, 41: 5, 43: 5, 45: 5, 47: 5, 37: 4 };
const PAD_BASE = 48; // C3..G3 -> tracks 1..8 for pad grids that start there

export function noteToTrack(note) {
  if (note in GM) return GM[note];
  if (note >= PAD_BASE && note < PAD_BASE + 8) return note - PAD_BASE;
  return -1;
}

let access = null;

function onMessage(e) {
  const [status, a = 0, b = 0] = e.data;
  const kind = status & 0xf0;
  if (status === 0xfa || status === 0xfc) return toggle(); // Start / Stop
  if (kind === 0x90 && b > 0) {
    const i = noteToTrack(a);
    if (i >= 0) hit(i, Math.max(0.05, b / 127));
  } else if (kind === 0xb0) {
    const v = b / 127;
    if (a >= 70 && a <= 77) store.update((st) => setParam(st, a - 70, 'vol', v));
    else if (a === 7) store.update((st) => setGlobal(st, 'master', v));
  }
}

function inputs() {
  return access ? [...access.inputs.values()] : [];
}

function wire() {
  for (const input of inputs()) input.onmidimessage = onMessage;
}

/**
 * Ask for MIDI access. `report(text, warn)` is called now and whenever a
 * device is plugged in or pulled out mid-session.
 */
export async function connectMidi(report) {
  if (!navigator.requestMIDIAccess) {
    report('MIDI is not available in this browser. Chrome and Edge support it; Safari does not.', true);
    return false;
  }
  try {
    access = await navigator.requestMIDIAccess({ sysex: false });
  } catch {
    report('MIDI access was refused or is blocked here.', true);
    return false;
  }
  const describe = () => {
    const names = inputs().filter((i) => i.state === 'connected').map((i) => i.name);
    return names.length ? `MIDI: ${names.join(', ')}` : 'MIDI is on. No device connected yet: plug one in.';
  };
  wire();
  report(describe());
  access.onstatechange = (e) => {
    wire();
    const gone = e.port.type === 'input' && e.port.state === 'disconnected';
    report(gone ? `MIDI device unplugged: ${e.port.name}. ${describe()}` : describe(), gone);
  };
  return true;
}
