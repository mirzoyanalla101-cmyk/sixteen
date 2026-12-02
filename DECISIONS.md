# Decisions

There is no client for this project, so I made the client's calls myself. Each one is written down with its reason, before I built the thing it affects, because every one of them is cheaper to decide now than to undo in week three.

---

## Phase 0: what one beep taught me

### 0.1 Autoplay: no sound before the user does something

**The rule.** Browsers won't let a page make sound until the person has interacted with it. An `AudioContext` created before that starts in the `suspended` state, and `resume()` called outside a gesture doesn't do anything. The rule exists because pages used to blast audio and video at people the moment they arrived. Since it was introduced (Chrome 66, 2018), audible playback has needed a *user activation*.

**What satisfies it.** A real input event: `pointerdown`, `pointerup`, `click`, `keydown` or `touchend`. Calling `resume()` (or creating the context) inside that event's handler counts. Hover, scroll and `mousemove` don't. On iOS Safari it has to happen inside the event handler, synchronously, not after an `await`.

**What I do about it.** The app wants to be ready the instant someone presses something. So the context is created and resumed on the **first `pointerdown` or `keydown` anywhere on the page** (a capture listener in `engine.js`). It doesn't wait for the Play button. By the time a finger lands on a pad or on Play, the context is usually already running, and the first sound isn't delayed by context start-up.

### 0.2 The context's states

- `suspended`: created before a gesture, or paused by `suspend()`. `currentTime` stands still.
- `running`: processing audio; `currentTime` advances.
- `closed`: after `close()`; it can't be used again.
- `interrupted` (Safari / iOS): the system took the audio away, for example during a phone call or Siri.

`resume()` moves `suspended → running`. `suspend()` moves it back. The OS can move it to `interrupted` and then back.

**A hidden tab for ten minutes.** On desktop Chrome and Firefox the context keeps `running`, and audio that is already scheduled keeps playing. What stops working is the main thread's timers, which get throttled (see AUDIO.md). On iOS, locking the phone or switching apps suspends or interrupts the context. When you come back it may stay suspended until the next gesture. So the app listens to `statechange`. If the context stops running while we think we are playing, it shows "Audio was paused by the system… Press Play to resume". Pressing Play always calls `resume()`. **The play button never silently does nothing.**

### 0.3 The click

A gain that jumps from 0 to 1 puts a step into the waveform. A step contains every frequency at once, so you hear a broadband tick. The same thing happens at the end if the sound is cut while the wave isn't at zero.

**The fix.** Never jump. Every voice uses one helper (`envelope()` in `src/audio/envelope.js`):

- `setValueAtTime(0.0001, t)`, then
- `exponentialRampToValueAtTime(peak, t + attack)` with an attack of 1–6 ms, then
- `exponentialRampToValueAtTime(0.0001, t + attack + decay)`, and only then `stop()`.

Exponential ramps can't start or end at exactly 0, because they are computed in the log domain and log(0) is undefined. So the floor is 0.0001 (−80 dB), which is silent for practical purposes. The choke group and knob changes never jump either: they glide with `setTargetAtTime`.

### 0.4 Sample rate

Headless Chromium in my test environment reports **44,100 Hz**. Many laptops and most phones report 48,000 Hz, because they follow the output device. The Engine panel shows the rate on whatever machine you are on. **TODO: fill in your desk machine ___ Hz and your phone ___ Hz.** The app reads `ctx.sampleRate` everywhere and never assumes a value:

- the noise buffer is `sampleRate` samples long (exactly one second),
- the offline export renders at the live context's rate,
- the WAV header writes the real rate.

**What breaks if you hard-code 44,100 on a 48 kHz device.** Buffers are the wrong length, so a "one-second" noise loop is 0.92 s. A WAV header that says 44,100 with samples rendered at 48,000 plays back 8.8% slow and a semitone and a half flat.

---

## Phase 1: scope

### 1.1 Sixteen steps of what

**One bar of sixteenth notes, 4/4 only, always 16 steps.** No triplet mode, no 32 steps, no 3/4.

The reason is that a fixed grid keeps four things simple at once. The grid UI is always 16 columns. The share format is a fixed 84 bytes. The scheduler's step is always a sixteenth. And the phone layout can be two neat rows of 8. Swing gives most of the triplet feel people actually want, since 66.7% swing *is* a triplet shuffle. Variable length is the first stretch goal if this ever needs it.

### 1.2 Tracks and pitch

- **One note per track per step.** There are no chords.
- **The two melodic tracks have a pitch per step**, taken from **8 notes of A minor pentatonic** (A C D E G A C D over two octaves).
- There is no piano roll. The grid stays two-dimensional: pitch is a *value* on a step, set by dragging the step up and down or with Shift+↑/↓, exactly like velocity on the drum tracks.

A pentatonic scale has no "wrong" notes, so random pitches (including "Vary") sound musical by accident. That was the goal.

### 1.3 Per-step properties: velocity only

**I chose velocity, with three levels (soft, medium, hard).**

- Velocity is the single biggest source of groove in a drum pattern: ghost notes on the hats and accents on the snare.
- It fits the gesture I already need, a vertical drag on a lit step. That same gesture is the pitch control on melodic tracks, so there is **one** gesture to learn.
- Three levels fit in 2 bits, which with on/off makes exactly the 2 bits per step in the share link.

**I didn't choose probability or micro-timing.** Each would need a second per-step value, which means a second gesture or a mode. That doubles the UI problem. Both are stretch goal 1.

**Later (stretch goal 1): both are in, using the mode I avoided at first.** I kept **one gesture**, a vertical drag on a lit step (or Shift+↑/↓). A bar above the grid says what that gesture sets and lets you switch: *Velocity / pitch · Chance · Nudge*. A mode is the price, so the bar spells out *"Drag a lit step up or down to set…"* instead of hiding it.

- **Chance:** four levels (always, 75%, 50%, 25%), rolled each time the step is booked. Live play uses `Math.random`. The export uses a seeded generator, so the same beat exports the same way every time.
- **Nudge:** −3…+3 eighths of a step (±47 ms at 120 bpm), so it can't reach the next step. Drag up for later.
- **A newly switched-on step starts plain** (always plays, exactly on the grid). A velocity change keeps its chance and nudge.
- **Recorded hits are fully quantised** (nudge 0) rather than keeping their human offset. The offset is measured against `outputLatency`, which is only an estimate, and badly wrong over Bluetooth, so "keeping the feel" would partly keep measurement error.

### 1.4 Patterns and songs

**First version:** pattern chaining was cut, so that the MUST list, the share link and export got finished properly.

**Second version (phase 7.2):** it is in, kept as small as the brief asked:

- **Four patterns (A–D)** and **a chain, which is just a list of pattern indexes** (1–8 long).
- **Song off** (the default): the pattern on screen loops. Picking another one switches at the next bar line.
- **Song on:** the chain plays in order and repeats.
- **Each kit ships with pattern B = A plus a fill**, and the chain A A A B, so "Song" does something musical the first time.
- **The edit-at-the-boundary rule:** a bar's pattern is decided when its first step is booked, up to 300 ms before you hear it. Editing the *next* pattern keeps working right up to the moment it plays: steps are read when booked, and `patch()` adds steps switched on inside the window. Changing *which* pattern comes next takes effect from the following bar if you are inside that last 300 ms.

### 1.5 What is saved, and where

| What | Where | When |
|---|---|---|
| The whole instrument (pattern, notes, 32 knobs, tempo, swing, master) | `localStorage`, key `sixteen.v1` | 300 ms after the last change, plus immediately on `pagehide` |
| The same, frozen | the share link (`#b…`, 113 characters) | when you press Copy share link |
| Undo history | memory only | lost on reload, on purpose |
| Which track is selected, panel state, cursor | memory only | not worth persisting |

**An accidental tab close** loses at most the last 300 ms of edits. In practice it loses nothing, because `pagehide` writes immediately.

**If storage is unavailable** (private mode, quota full, blocked), the app keeps working and shows one warning that points to the share link as the way to keep the beat.

### 1.6 The ten-second test (a prediction, to be checked with real people)

> A stranger opens the link. They see a warm grey box with a big orange **Play** button and a grid that **already has a beat in it**: a dusty 90 bpm pattern with bass. Nothing is playing, because it can't be until they touch something (0.1). They press Play, because it's the only coloured button. Within ten seconds they hear a beat and see a ring moving across it. Then they tap a square, and it lights up and makes its sound as they touch it.

How this squares with 0.1: the strongest version would already be playing, and it can't be. So the next best thing is that **the pattern is already there and one press away**, and that the press also unlocks audio. Nothing on screen has to be read first.

What I expect to go wrong: people won't discover dragging a lit step for velocity, and won't find the Engine panel. Neither one blocks the ten seconds.

### 1.7 The cut list

| | Item | Status |
|---|---|---|
| MUST | rock-solid clock | ✅ look-ahead scheduler, measured (AUDIO.md) |
| MUST | eight synthesised sounds that are usable | ✅ (still needs a second pair of ears) |
| MUST | grid, play/stop, tempo, per-track volume | ✅ |
| MUST | local persistence | ✅ |
| SHOULD | swing | ✅ |
| SHOULD | per-step velocity | ✅ |
| SHOULD | share URL | ✅ hand-packed, 113 chars |
| SHOULD | record to a file | ✅ offline render → hand-written WAV |
| SHOULD | pattern chaining | ✅ 4 patterns + chain (second version, 1.4) |
| COULD | short links | ✅ optional API; the app works without it |
| COULD | output meter | ✅ |
| COULD | pattern mutation ("Vary") | ✅ |
| COULD | echo (delay send) | ✅ tempo-synced, feedback capped at 0.85 |
| COULD | MIDI in | ✅ notes play voices, CC 70–77 = track volumes, Start/Stop |
| COULD | setInterval clock switch (2.1, to hear the mistake) | ✅ Engine panel |
| COULD | samples (7.3) | ✅ drop or pick a file per track; links say honestly what is missing |
| STRETCH | live record with quantise (4) | ✅ Rec, quantised on the audio clock as heard |
| STRETCH | MIDI file export (8) | ✅ hand-written SMF |
| STRETCH | per-step chance and nudge (1) | ✅ one gesture, three modes |
| COULD | reverb, per-track filter, spectrum visualisation | ❌ not started |

*If the clock is not solid, nothing else is worth anything.* The clock came first and has its own measurements.

---

## Later decisions

- **Look-ahead is 300 ms and the scheduler ticks every 25 ms.** The reasoning is in AUDIO.md. This is longer than the usual 100 ms, because I promised to survive a 200 ms main-thread stall.
- **Tempo change mid-play:** steps already booked keep the old spacing, and new steps use the new tempo. With a 300 ms window, the change is fully audible within about 0.3 s. Rescheduling would mean cancelling nodes that are already started.
- **A step switched on inside the booked window** is booked immediately at its planned time (`scheduler.patch`), so it doesn't wait a loop. **A step switched off** inside the window still plays once, because un-booking would mean keeping a handle to every voice. I accepted that and wrote it down here.
- **Clipping:** a compressor on the master works as a soft limiter (threshold −6 dB, ratio 14:1, attack 2 ms). Default levels leave headroom, and the meter turns orange near 0 dBFS. I chose the limiter over "show a meter and let them deal with it", because people wearing headphones shouldn't have to.
- **Export:** 4 bars plus a **2-second tail**, so an open hat or a long kick on the last step rings out instead of being cut off. The file is therefore not a seamless loop. A loop-exact export, with the tail wrapped around to the start, is the right next step for producers.
- **Export file name:** `sixteen-<bpm>bpm-<yyyy-mm-dd>.wav`.
- **Hidden tab:** keep playing. Ticks come from a Web Worker, whose timers aren't throttled the way main-thread timers are. As insurance the look-ahead widens to 1 s while the tab is hidden.
- **Share link versioning:** the first byte is the version. A link from a future version and a damaged link each show one sentence and load your last beat instead. Neither one produces silence or noise.
- **State and link version 2:** four patterns, the chain, a fifth knob per track (echo send) and the delay settings. **Version-1 links still open:** they are decoded by the old reader in `shareV1.js` and upgraded. A v1 state in localStorage is upgraded on first load, so nobody loses a beat by updating. Empty patterns are left out of the link, so a one-pattern beat is 133 characters and four full patterns are 325.
- **Echo:** one delay on a send bus, its time a note division (1/8, dotted 1/8, 1/4) that follows the tempo. The feedback knob maps 0..1 to 0..**0.85**, so the loop gain can never reach 1. The low-pass in the loop is a Butterworth (no resonant peak), so it can't push the loop gain above the knob's value. The export's tail grows to fit the echoes (up to 8 s).
- **Offline pre-roll:** the master `DynamicsCompressor` starts cold in a fresh `OfflineAudioContext` and squashed the first hit by about 11 dB. The export renders 250 ms of silence first and trims it.
- **MIDI:** asked for only on an explicit button press, because it triggers a permission prompt. Without Web MIDI (Safari, sandboxed frames) it says so in one sentence and nothing else changes. Unplugging a device mid-session is reported, and the app keeps playing.
- **Samples live outside the instrument state.** A few MB of audio can't go in a link, an undo snapshot or localStorage. They go in IndexedDB instead (one record per track, raw PCM), and if IndexedDB is missing they last until the tab closes. Loading or removing a sample is not an undo step.
- **Sample limits:** at most 30 MB per file, the first **6 s** kept (a 30-second file dropped on a drum track is trimmed, and the status line says so), at most 2 channels, and leading silence below −60 dB removed (up to 0.5 s). On a sample, Tone means pitch (±12 semitones, plus the scale note on melodic tracks) and Decay means how much of it plays before a fade-out.
- **Links and samples (7.3):** link version 3 adds one byte, a bitmask of the tracks that had a sample. The sender is told their samples won't travel. The receiver is told which tracks are playing the built-in sound instead. A silent track would be worse than a message. Version-2 links still open.
- **Live recording:** a hit is placed on the nearest booked step, judged at `ctx.currentTime − outputLatency`, because people play to what they hear. A hit more than 3/4 of a step from any step is ignored. The hit always sounds immediately, and the scheduler is told not to play it again if its step is still ahead in the booked window. **A take, from Rec on until Rec off or Stop, is one undo step.**
- **MIDI file:** format 0, 96 PPQ. Drums on channel 10 with GM notes (kick 36, snare 38, closed hat 42, open hat 46, clap 39, tom 45), bass and lead on channels 1 and 2 at their real pitches, swing baked into tick positions, and velocities 50 / 90 / 120. The bar count is the same as the audio export.
- **State version 3 / link version 4 (chance and nudge):** each pattern stores two more 8×16 grids. In the link, each pattern gets the shortest of three encodings: *none* (1 byte), *sparse* (1 + 1 + 2 bytes per tweaked step), or *dense* (1 + 96 bytes). Dusty, with its five tweaks across two patterns, is 231 characters. The worst case (every step tweaked, four patterns) is 844. Links of versions 1 to 3 and stored states of versions 1 and 2 all still load. I fuzzed 20,000 random version-4 payloads: none threw an exception or produced an out-of-range value.
- **Short-link API:** stores only `(id, code, created_at)`. Rate limiting uses a salted hash of the IP held in memory and never written anywhere.
