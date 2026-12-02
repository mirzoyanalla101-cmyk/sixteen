# Sixteen

**An eight-track, sixteen-step groovebox that runs in your browser.** The drums are synthesised from oscillators and noise. There are four patterns and a song chain, per-step chance and nudge, a tempo-synced echo, your own samples per track, live recording, MIDI in, and WAV and MIDI file export. Open the page, press Play, tap the grid. Send the beat to someone as a link.

React 18 + Vite, the Web Audio API used directly (no audio library), plain CSS, and one optional serverless API for short links. It is one app and one Vercel project.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/
npm run check      # every source file under 150 lines; no secrets in dist/
```

## Deploy (Vercel, free tier)

1. Push to GitHub and import the repo in Vercel. Vite is detected and `api/` becomes serverless functions automatically.
2. **The app is complete at this point.** Short links are optional.
3. Optional short links: create a free Neon database, run `db/schema.sql`, and add `DATABASE_URL` as an environment variable in Vercel (server-only, so **never** prefix it with `VITE_`).

### Proving the app works with the API down

- Remove `DATABASE_URL`. The functions then answer 503, the client times out after 2.5 s at most, and "Copy share link" falls back to the full 113-character link.
- Or build with `VITE_SHORTLINK_API=` (empty), which skips the API entirely.
- Or point `VITE_SHORTLINK_API` at a dead URL.

Every path ends with a working link. Only a `#s-…` short link can't open while the API is down, and it says so in one sentence.

## Project layout

```
src/
  audio/    envelope (click-free ramps, noise) · drums · melodic · graph · ticker · scheduler · engine
  state/    constants · kits · store (undo) · edit (pure updates) · share (byte packing) · persist · shortlink · status
  export/   render (OfflineAudioContext) · wav (header by hand) · download (blob URL, revoked)
  ui/       Knob · StepGrid · TrackRow · TrackKnobs · Transport · Meter · TrackPanel · Actions · EnginePanel · hooks
api/        links.js (POST) · links/[id].js (GET) · _lib.js (Neon, rate limit)
db/         schema.sql
```

The docs at the root are the real write-up: **AUDIO.md** (the clock, the sounds, measurements), **DESIGN.md**, **INTERACTIONS.md** and **DECISIONS.md**.

## What the phone does, and doesn't

**It does:** everything. It plays, edits (two lines of 8 steps per track, about 35 px squares), tweaks the sound (one track's knobs at a time, in a panel), shares and exports. Audio starts on the first tap. If a call, the lock screen or the silent switch suspends audio, the app says so, and Play resumes it.

**It doesn't:** show all 32 knobs at once, drag-paint across tracks as comfortably as a mouse does, or keep playing reliably with the screen locked. That last one depends on the OS, and iOS usually suspends the context.

**iOS silent switch:** in many iOS versions, Web Audio follows the ringer switch, so with the switch on silent you may hear nothing. Turn the ringer on.

## Bluetooth headphones

They add roughly 100–250 ms of output latency. The playhead compensates (it reads `outputLatency`), so the lights match what you hear. But tapping a pad will feel late, and nothing in a web page can fix that honestly. Use wired headphones or speakers to play live.

## Share links

- `#b…` is the whole instrument in hand-packed bytes: version, tempo, swing, master, flags, pattern mask, chain (2 bits per entry), delay, 40 knobs (1 byte each), then 48 bytes per non-empty pattern (2 bits per step, 4 bits per note).
- **One pattern: 133 characters; all four: 325.** The naive JSON + base64 link for a kit is about 1,050 characters (version 1) and 2,743 (version 2: the Dusty kit with patterns A and B, packed into 197).
- **Version-1 links** (84 bytes, 113 characters) still open and are upgraded.
- A short link is `#s-` plus a 7-character id, looked up through the API.
- The first byte is a version. Links from a future version, and damaged links, fail politely.

## Known limits / not built

- **Reverb** and a **per-track filter** are not built (cut list in DECISIONS.md).
- **Chance isn't written to the MIDI file.** MIDI can't express it, so every step is exported and the producer decides. Nudge is written.
- **Samples** stay in the browser that loaded them (IndexedDB) and never travel in a share link. The receiver is told which tracks fell back to the built-in sound.
- **A sampled open hat isn't choked** by the closed hat. The choke group only applies to the synth hats.
- **MIDI** needs Chrome or Edge (Web MIDI). It doesn't work inside the Claude artifact viewer.
- **Switching off a step** less than 300 ms before it plays still plays it once (AUDIO.md §3).
- **The short-link rate limit** is in memory, per serverless instance: a soft limit that is fine for a portfolio project. A real deployment would put it in the database or at the edge.
- **The export is 4 bars plus a 2 s tail**, so it isn't a seamless loop.

## Still to do by hand

These need ears, people or real devices. Code can't do them.

- [ ] **Phase 2.1:** switch the Engine panel to the `setInterval` clock, listen for 30 s and 2 min, switch tabs, and write what it sounded like in AUDIO.md §1.
- [ ] **MIDI** with a real controller: plug it in mid-session, then pull it out mid-session.
- [ ] **Live recording by ear:** do recorded hits land where you meant them? Try with wired headphones and with Bluetooth.
- [ ] **Open the exported `.mid`** in a DAW (GarageBand, Ableton, Reaper) and check the swing and the drum mapping.
- [ ] **Measurements on a real machine and a phone:** AUDIO.md §6 currently has headless-browser numbers.
- [ ] **Tap-to-sound** measured with a microphone (INTERACTIONS.md, Latency).
- [ ] **Swing by ear:** 50% straight, 65% shuffle.
- [ ] **Sounds judged by someone else**, and the four kits checked as genuinely distinct.
- [ ] **Lighthouse on the deployed URL:** LCP, CLS, INP.
- [ ] **iPhone and Android, in both browsers each** (phase 8.1).
- [ ] **The final test:** five strangers told only "press play", one musician, one non-musician. Record what they did first against the prediction in DECISIONS.md 1.6.
- [ ] **Make an 8-bar loop you like**, export it, and listen the next day on different speakers.

## Results from the final test

_(Fill in after phase 9: what people did first, what they didn't find, what you fixed, and what you didn't.)_
