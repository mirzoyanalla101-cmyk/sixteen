// Getting bytes to the user. On your own site: a Blob, an object URL, a click,
// and - the part people forget - revoking the URL afterwards.
// Inside the Claude artifact viewer, page-started downloads are blocked and
// .wav / .mid are not allowed types, so we hand over a .zip (stored, uncompressed,
// written by hand below) through the viewer's downloads capability.

let viewerDownloads = null;
try {
  window.claude?.use?.('downloads').then((d) => (viewerDownloads = d)).catch(() => {});
} catch {
  /* not in the viewer */
}

export function exportName(st, suffix = '') {
  const day = new Date().toISOString().slice(0, 10);
  return `sixteen-${st.bpm}bpm-${day}${suffix}`;
}

/** Resolves to the filename actually offered. Throws { code } on refusal. */
export async function saveFile(name, ext, bytes, mime) {
  if (viewerDownloads) {
    await viewerDownloads.save({ filename: `${name}.zip`, data: zipStored(`${name}.${ext}`, bytes) });
    return `${name}.zip`;
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000); // revoke, or the blob lives until unload
  return `${name}.${ext}`;
}

export const saveWav = (name, bytes) => saveFile(name, 'wav', bytes, 'audio/wav');
export const saveMidi = (name, bytes) => saveFile(name, 'mid', bytes, 'audio/midi');

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(d) {
  let c = ~0;
  for (let i = 0; i < d.length; i++) c = CRC_TABLE[(c ^ d[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

/** A one-file ZIP with no compression: local header, data, central directory, end record. */
function zipStored(filename, data) {
  const name = new TextEncoder().encode(filename);
  const crc = crc32(data);
  const local = new DataView(new ArrayBuffer(30));
  const central = new DataView(new ArrayBuffer(46));
  const end = new DataView(new ArrayBuffer(22));
  const common = (dv, o) => {
    dv.setUint16(o, 20, true); // version needed
    dv.setUint16(o + 8, 0x21, true); // date: 1980-01-01
    dv.setUint32(o + 10, crc, true);
    dv.setUint32(o + 14, data.length, true); // compressed size
    dv.setUint32(o + 18, data.length, true); // uncompressed size
    dv.setUint16(o + 22, name.length, true);
  };
  local.setUint32(0, 0x04034b50, true);
  common(local, 4);
  central.setUint32(0, 0x02014b50, true);
  central.setUint16(4, 20, true); // version made by
  common(central, 6);
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, 1, true);
  end.setUint16(10, 1, true);
  end.setUint32(12, 46 + name.length, true);
  end.setUint32(16, 30 + name.length + data.length, true);
  return new Blob([local, name, data, central, name, end]);
}
