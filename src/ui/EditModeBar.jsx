import { MODES, useEditMode, setMode } from './editMode.js';

/** Says out loud what a vertical drag on a lit step does, and lets you change it. */
export default function EditModeBar() {
  const mode = useEditMode();
  return (
    <div className="editmode">
      <span className="hint">Drag a lit step up or down to set</span>
      <div className="group seg" role="radiogroup" aria-label="What dragging a step changes">
        {MODES.map((m) => (
          <button key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}
