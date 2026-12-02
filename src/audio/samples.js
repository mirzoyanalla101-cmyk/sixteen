import { TRACKS, SCALE } from '../state/constants.js';
import { releaseOnEnd } from './envelope.js';
import { putSample, deleteSample, readAll } from './sampleDb.js';

// Samples (brief 7.3): drop a short audio file on a track and it replaces the
// synth voice. Kept OUTSIDE the instrument state on purpose: a few MB of audio
// can't go in a share link or an undo snapshot. Links carry only a bitmask of
// which tracks had samples, so the receiver can be told what is missing.

export const MAX_SECONDS = 6;
const MAX_BYTES = 30 * 1024 * 1024;
const SILENCE = 0.001; // -60 dB: leading silence below this is trimmed (up to 0.5 s)

const slots = Array(TRACKS.length).fill(null); // { name, buffer, seconds }
let version = 0;
const subs = new Set();
const emit = () => {
  version++;
  subs.forEach((f) => f());
};

export const getSample = (i) => slots[i];
export const sampleMask = () => slots.reduce((m, s, i) => (s ? m | (1 << i) : m), 0);
export const subscribeSamples = (f) => (subs.add(f), () => subs.delete(f));
export const samplesVersion = () => version;

/** Copy at most MAX_SECONDS, at most 2 channels, starting after any leading silence. */
function trim(decoded) {
  const sr = decoded.sampleRate;
  const chans = Math.min(2, decoded.numberOfChannels);
  const data = Array.from({ length: chans }, (_, c) => decoded.getChannelData(c));
  let start = 0;
  const maxSkip = Math.min(decoded.length, Math.round(sr * 0.5));
  while (start < maxSkip && data.every((d) => Math.abs(d[start]) < SILENCE)) start++;
  const length = Math.max(1, Math.min(decoded.length - start, Math.round(sr * MAX_SECONDS)));
  const out = new AudioBuffer({ length, numberOfChannels: chans, sampleRate: sr });
  data.forEach((d, c) => out.copyToChannel(d.subarray(start, start + length), c));
  return out;
}

/** Decode a dropped/picked file into track i. Resolves to a sentence for the status line. */
export async function loadSampleFile(ctx, i, file) {
  if (file.size > MAX_BYTES) return `"${file.name}" is too big (over 30 MB). Try a short one-shot.`;
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    return `Couldn't read "${file.name}" as audio. WAV, MP3, OGG and M4A usually work.`;
  }
  const buffer = trim(decoded);
  slots[i] = { name: file.name, buffer, seconds: decoded.duration };
  emit();
  putSample(i, file.name, buffer);
  const long = decoded.duration > MAX_SECONDS + 0.05;
  return `${TRACKS[i].name} now plays "${file.name}"` +
    (long ? ` (kept the first ${MAX_SECONDS} s of ${decoded.duration.toFixed(1)} s).` : '.');
}

export function clearSample(i) {
  slots[i] = null;
  emit();
  deleteSample(i);
}

export async function restoreSamples() {
  const found = await readAll();
  found.forEach(({ i, name, buffer }) => (slots[i] = { name, buffer, seconds: buffer.duration }));
  if (found.length) emit();
  return found.length;
}

/**
 * The sample voice. Tone = pitch (±12 semitones; melodic tracks add the step's
 * scale note), Decay = how much of the sample plays before a fade-out.
 */
export function playSample(ctx, out, t, a, p, note, buffer, melodic) {
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = buffer;
  const semis = (p.tone - 0.5) * 24 + (melodic ? SCALE[note] : 0);
  src.playbackRate.value = 2 ** (semis / 12);
  src.connect(g).connect(out);
  const natural = buffer.duration / src.playbackRate.value;
  const len = Math.min(natural, 0.04 + p.decay * p.decay * MAX_SECONDS);
  const hold = Math.max(0.004, len - Math.min(0.08, len * 0.4));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(a, 0.0002), t + 0.002); // no click at the start
  g.gain.setValueAtTime(Math.max(a, 0.0002), t + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len); // ...or at the cut
  src.start(t);
  src.stop(t + len + 0.01);
  releaseOnEnd(src, [src, g]);
}
