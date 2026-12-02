import { useRef, useState, useCallback } from 'react';
import { useInstrument } from '../state/store.js';
import { TRACKS } from '../state/constants.js';
import { useGridPointer } from './useGridPointer.js';
import { useGridKeys } from './useGridKeys.js';
import { usePlayhead, PLAYHEAD_CSS } from './usePlayhead.js';
import TrackRow from './TrackRow.jsx';
import { useEditMode } from './editMode.js';
import './grid.css';

export default function StepGrid({ selected, onSelect }) {
  const st = useInstrument();
  const gridRef = useRef(null);
  const [cursor, setCursor] = useState({ i: 0, s: 0 });
  const mode = useEditMode();

  const focusCell = useCallback((i, s) => {
    setCursor({ i, s });
    gridRef.current?.querySelector(`.cell[data-t="${i}"][data-s="${s}"]`)?.focus({ preventScroll: true });
  }, []);

  const pointer = useGridPointer(focusCell);
  const onKeyDown = useGridKeys(focusCell);
  usePlayhead(gridRef);

  return (
    <>
      <style>{PLAYHEAD_CSS}</style>
      <div
        className="grid"
        role="grid"
        aria-label="Pattern: 8 tracks by 16 steps"
        ref={gridRef}
        data-step="-1"
        onKeyDown={onKeyDown}
        {...pointer}
      >
        {TRACKS.map((t, i) => (
          <TrackRow
            key={t.id}
            index={i}
            st={st}
            cursor={cursor}
            selected={selected === i}
            onSelect={onSelect}
            mode={mode}
          />
        ))}
      </div>
    </>
  );
}
