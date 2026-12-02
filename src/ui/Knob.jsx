import { useRef, useState } from 'react';
import { store } from '../state/store.js';
import { clamp } from '../state/constants.js';
import { ensureAudio } from '../audio/engine.js';
import './knob.css';

// One knob for the whole app. Value is always 0..1; the caller maps it.
// - vertical drag (like hardware), pointer capture so the drag survives leaving the knob
// - Shift = fine, double-click = reset, arrows / PageUp / PageDown / Home / End
// - one drag = one undo step; a burst of key presses = one undo step

const A0 = -2.36; // -135 degrees
const A1 = 2.36;
const PX_FULL = 180; // pixels of travel for 0 -> 1
const PX_FINE = 900;

function arc(a0, a1) {
  const pt = (a) => [20 + 15 * Math.sin(a), 20 - 15 * Math.cos(a)];
  const [x0, y0] = pt(a0);
  const [x1, y1] = pt(a1);
  return `M${x0} ${y0}A15 15 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
}
const TRACK = arc(A0, A1);

export default function Knob({ label, ariaLabel, value, onChange, defaultValue = 0.5, format }) {
  const drag = useRef(null);
  const lastKey = useRef(0);
  const [active, setActive] = useState(false);
  const angle = A0 + (A1 - A0) * value;
  const text = format(value);

  function onPointerDown(e) {
    ensureAudio();
    e.preventDefault();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, v: value };
    store.begin();
    setActive(true);
  }
  function onPointerMove(e) {
    const d = drag.current;
    if (!d) return;
    onChange(clamp(d.v + (d.y - e.clientY) / (e.shiftKey ? PX_FINE : PX_FULL), 0, 1));
  }
  function endDrag() {
    if (!drag.current) return;
    drag.current = null;
    setActive(false);
    store.end();
  }
  function onDoubleClick() {
    store.end(); // close any open gesture first
    store.begin();
    onChange(defaultValue);
    store.end();
  }
  function onKeyDown(e) {
    const delta = { ArrowUp: 0.01, ArrowRight: 0.01, ArrowDown: -0.01, ArrowLeft: -0.01, PageUp: 0.1, PageDown: -0.1 }[e.key];
    let v = value;
    if (delta != null) v += delta * (e.shiftKey && Math.abs(delta) < 0.05 ? 0.25 : 1);
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 1;
    else return;
    e.preventDefault();
    e.stopPropagation();
    const now = performance.now();
    if (now - lastKey.current > 700) {
      store.end();
      store.begin();
    }
    lastKey.current = now;
    onChange(clamp(v, 0, 1));
  }

  return (
    <div
      className={`knob${active ? ' active' : ''}`}
      tabIndex={0}
      role="slider"
      aria-label={ariaLabel || label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      aria-valuetext={text}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onBlur={() => store.end()}
    >
      <span className="knob-val">{text}</span>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="11" className="knob-cap" />
        <path d={TRACK} className="knob-track" />
        {value > 0.002 && <path d={arc(A0, angle)} className="knob-arc" />}
        <line x1="20" y1="20" x2="20" y2="11" className="knob-ptr" transform={`rotate(${(angle * 180) / Math.PI} 20 20)`} />
      </svg>
      <span className="knob-lab">{label}</span>
    </div>
  );
}

// Formatters shared by callers.
export const pct = (v) => `${Math.round(v * 100)}`;
export const panText = (v) => (v < 0.48 ? `L${Math.round((0.5 - v) * 200)}` : v > 0.52 ? `R${Math.round((v - 0.5) * 200)}` : 'C');
