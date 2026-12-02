import { store, useInstrument } from '../state/store.js';
import { PATTERN_NAMES, MAX_CHAIN } from '../state/constants.js';
import { isEmptyPattern } from '../state/pattern.js';
import { selectPattern, toggleSong, copyPattern, pastePattern, hasClipboard, chainAdd, chainRemove } from '../state/edit.js';
import { say } from '../state/status.js';
import './patterns.css';

// Four patterns and a song chain.
// - Loop mode (Song off): the pattern on screen loops. Picking another one
//   switches at the next bar line, like hardware.
// - Song mode: the chain plays in order and repeats. "+ A" appends the pattern
//   on screen; tapping a chain slot removes it.
// Selecting a pattern is not an undo step (it changes what you see, not the music).

export default function PatternBar() {
  const st = useInstrument();
  const name = PATTERN_NAMES[st.current];

  return (
    <>
      <div className="group" role="group" aria-label="Pattern being edited">
        {PATTERN_NAMES.map((n, k) => (
          <button
            key={n}
            className={`pat${isEmptyPattern(st.patterns[k]) ? ' empty' : ''}`}
            data-p={k}
            aria-pressed={st.current === k}
            aria-label={`Pattern ${n}${isEmptyPattern(st.patterns[k]) ? ', empty' : ''}`}
            onClick={() => store.update((x) => selectPattern(x, k))}
          >
            {n}
          </button>
        ))}
        <button onClick={() => { store.update(copyPattern); say(`Copied pattern ${name}.`); }}>Copy</button>
        <button
          disabled={!hasClipboard()}
          onClick={() => { store.commit(pastePattern); say(`Pasted into pattern ${name}.`); }}
        >
          Paste
        </button>
      </div>
      <div className="group chain" role="group" aria-label="Song chain">
        <button aria-pressed={st.song} onClick={() => store.commit(toggleSong)}>
          Song {st.song ? 'on' : 'off'}
        </button>
        <span className={st.song ? 'slots' : 'slots off'}>
          {st.chain.map((k, j) => (
            <button
              key={j}
              className="slot"
              aria-label={`Chain position ${j + 1}: pattern ${PATTERN_NAMES[k]}. Remove`}
              disabled={st.chain.length <= 1}
              onClick={() => store.commit((x) => chainRemove(x, j))}
            >
              {PATTERN_NAMES[k]}
            </button>
          ))}
          <button
            className="slot add"
            disabled={st.chain.length >= MAX_CHAIN}
            aria-label={`Add pattern ${name} to the end of the chain`}
            onClick={() => store.commit((x) => chainAdd(x, x.current))}
          >
            + {name}
          </button>
        </span>
      </div>
    </>
  );
}
