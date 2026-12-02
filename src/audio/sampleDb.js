// Samples are too big for localStorage (a few MB of PCM), so they live in
// IndexedDB: one record per track, raw Float32 channel data + sample rate.
// Everything here fails soft: no IndexedDB (private mode, sandboxed frame)
// just means samples last until the tab closes.

const DB = 'sixteen';
const STORE = 'samples';

function open() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('no indexedDB'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  try {
    const db = await open();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return undefined;
  }
}

export function putSample(i, name, buffer) {
  const channels = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c).slice());
  return run('readwrite', (s) => s.put({ name, sampleRate: buffer.sampleRate, channels }, i));
}

export const deleteSample = (i) => run('readwrite', (s) => s.delete(i));

/** [{ i, name, buffer }] for every stored track. AudioBuffers need no context. */
export async function readAll() {
  const out = [];
  for (let i = 0; i < 8; i++) {
    const rec = await run('readonly', (s) => s.get(i));
    if (!rec?.channels?.length) continue;
    const buffer = new AudioBuffer({
      length: rec.channels[0].length,
      numberOfChannels: rec.channels.length,
      sampleRate: rec.sampleRate,
    });
    rec.channels.forEach((d, c) => buffer.copyToChannel(d, c));
    out.push({ i, name: rec.name, buffer });
  }
  return out;
}
