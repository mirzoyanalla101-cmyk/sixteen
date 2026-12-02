// A WAV file written by hand: a 44-byte RIFF header, then interleaved
// 16-bit little-endian PCM samples.
//
// offset size  field
//   0     4    "RIFF"
//   4     4    file size - 8
//   8     4    "WAVE"
//  12     4    "fmt "
//  16     4    16 (size of the fmt chunk)
//  20     2    1  (PCM, uncompressed)
//  22     2    channels
//  24     4    sample rate
//  28     4    byte rate = sampleRate * channels * 2
//  32     2    block align = channels * 2
//  34     2    16 (bits per sample)
//  36     4    "data"
//  40     4    data size in bytes
//  44     ...  samples: L R L R ...

export function encodeWav(buffer) {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const rate = buffer.sampleRate;
  const dataBytes = frames * channels * 2;
  const out = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(out);
  const ascii = (offset, s) => [...s].forEach((c, i) => v.setUint8(offset + i, c.charCodeAt(0)));

  ascii(0, 'RIFF');
  v.setUint32(4, 36 + dataBytes, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * channels * 2, true);
  v.setUint16(32, channels * 2, true);
  v.setUint16(34, 16, true);
  ascii(36, 'data');
  v.setUint32(40, dataBytes, true);

  const data = [];
  for (let c = 0; c < channels; c++) data.push(buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i])); // float -1..1 -> int16, clamped
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Uint8Array(out);
}
