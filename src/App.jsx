import { useEffect, useState } from 'react';
import { store } from './state/store.js';
import { bootState, startPersistence, clearHash } from './state/persist.js';
import { fromCode } from './state/share.js';
import { resolve } from './state/shortlink.js';
import { say } from './state/status.js';
import { TRACKS } from './state/constants.js';
import { restoreSamples } from './audio/samples.js';
import { engine } from './audio/engine.js';
import Transport from './ui/Transport.jsx';
import PatternBar from './ui/PatternBar.jsx';
import EditModeBar from './ui/EditModeBar.jsx';
import DelayControls from './ui/DelayControls.jsx';
import StepGrid from './ui/StepGrid.jsx';
import TrackPanel from './ui/TrackPanel.jsx';
import Actions from './ui/Actions.jsx';
import EnginePanel from './ui/EnginePanel.jsx';
import { Status, Banner, Help } from './ui/Status.jsx';
import { useShortcuts } from './ui/useShortcuts.js';

const BAD_LINK = {
  future: 'That link was made by a newer version of Sixteen, so it could not be opened. Your last beat is loaded instead.',
  damaged: 'That link looks damaged or cut off. Your last beat is loaded instead.',
};

/** Honest about what a link can't carry: the sender's own samples. */
function missingSamples(mask) {
  const names = TRACKS.filter((_, i) => mask & (1 << i)).map((t) => t.name);
  if (!names.length) return;
  say(`The sender used their own samples on ${names.join(', ')}. Samples can't travel in a link, so you're hearing the built-in sounds there.`, true);
}

// Decided before the first render so a shared beat never flashes the default one.
const boot = bootState();
store.replace(boot.state, false);

export default function App() {
  const [selected, setSelected] = useState(0);
  const [banner, setBanner] = useState(boot.from === 'link');
  useShortcuts(setSelected);

  useEffect(() => {
    const stop = startPersistence(() =>
      say('Could not save in this browser (storage full or blocked). Use Copy share link to keep this beat.', true));
    const showLink = (b, isBoot) => {
      if (b.error) say(BAD_LINK[b.error], true);
      if (b.from === 'link') {
        if (!isBoot) store.replace(b.state); // pasted into an open tab: undoable
        setBanner(true);
        missingSamples(b.samples);
      }
      if (b.shortId) {
        resolve(b.shortId).then((code) => {
          const r = code ? fromCode(code) : null;
          if (r?.state) {
            store.replace(r.state, !isBoot);
            setBanner(true);
            missingSamples(r.samples);
          } else say('The short-link service did not answer, so that link could not be opened. Your last beat is loaded instead.', true);
        });
      }
      if (b.from === 'link' || b.shortId || b.error) clearHash();
    };
    showLink(boot, true);
    restoreSamples(); // samples from last time, if this browser kept them
    // A link pasted into a tab that already has Sixteen open only changes the hash.
    const onHash = () => location.hash.length > 1 && showLink(bootState(), false);
    window.addEventListener('hashchange', onHash);
    return () => {
      stop();
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  // A phone call, lock screen or silent switch can suspend the context mid-play.
  useEffect(() => engine.subscribe(() => {
    const c = engine.context;
    if (engine.playing && c && c.state !== 'running')
      say('Audio was paused by the system (call, lock screen or silent mode). Press Play to resume.', true);
  }), []);

  return (
    <main className="unit">
      {banner && <Banner onClose={() => setBanner(false)} />}
      <Transport />
      <div className="patterns">
        <PatternBar />
        <DelayControls />
      </div>
      <EditModeBar />
      <StepGrid selected={selected} onSelect={setSelected} />
      <TrackPanel selected={selected} />
      <Actions />
      <Status />
      <Help />
      <EnginePanel />
    </main>
  );
}
