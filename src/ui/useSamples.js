import { useSyncExternalStore } from 'react';
import { subscribeSamples, samplesVersion, getSample } from '../audio/samples.js';

/** Re-render when a sample is loaded or cleared; returns a getter. */
export function useSamples() {
  useSyncExternalStore(subscribeSamples, samplesVersion);
  return getSample;
}
