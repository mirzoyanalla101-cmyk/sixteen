import { useSyncExternalStore } from 'react';

// One line of status text, readable by screen readers (rendered in a live region).
let msg = { text: '', warn: false };
const subs = new Set();

export function say(text, warn = false) {
  msg = { text, warn };
  subs.forEach((f) => f());
}

export const useStatus = () =>
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => msg);
