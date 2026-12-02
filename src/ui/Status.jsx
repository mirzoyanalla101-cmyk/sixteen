import { useStatus } from '../state/status.js';

export function Status() {
  const { text, warn } = useStatus();
  return (
    <div id="msg" className={warn ? 'warn' : ''} role="status" aria-live="polite">
      {text}
    </div>
  );
}

/** The first thing someone opening a shared link sees: one sentence, one action. */
export function Banner({ onClose }) {
  return (
    <div className="banner">
      <span>Someone sent you a beat. Press Play, then change anything.</span>
      <button onClick={onClose}>OK</button>
    </div>
  );
}

export function Help() {
  return (
    <p className="keys">
      Tap a track name to hear it. Drag across steps to paint; drag a lit step up or down for velocity
      (pitch on Bass and Lead, or chance / nudge: pick above the grid). A–D pick a pattern; Song plays the chain. <kbd>Space</kbd> play · grid: <kbd>←↑→↓</kbd> move, <kbd>Space</kbd> toggle,
      {' '}<kbd>Shift</kbd>+<kbd>↑↓</kbd> value · <kbd>1</kbd>–<kbd>8</kbd> pads · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo ·
      knobs: drag up/down, <kbd>Shift</kbd> for fine, double-click resets.
    </p>
  );
}
