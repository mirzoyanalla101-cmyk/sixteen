# Interactions

An instrument's interface has one job: let the hands get ahead of the thinking. This is every interaction in the app, and how each one behaves at its edges.

## The step grid

| Gesture | Result | Undo |
|---|---|---|
| Press an **off** step | Turns on at full velocity and plays its sound immediately | one step for the whole gesture |
| …keep dragging | **Paints** every step you pass over (across tracks too) | (same gesture) |
| Press an **on** step and release in place | Turns it off | one step |
| Press an **on** step, drag sideways onto another step | **Erase** mode: clears the first step and every step you pass | one step |
| Press an **on** step, drag **up/down** first (> 6 px) | Changes whatever the bar above the grid says, one value per 14 px:<br>• **Velocity / pitch:** soft, medium, hard on drums; 8 scale notes on Bass/Lead (they sound as they change)<br>• **Chance:** always, 75%, 50%, 25% (up = more often)<br>• **Nudge:** −3…+3 eighths of a step (up = later). The status line gives it in ms<br>The value shows in the status line while you drag | one step |

Mouse, pen and finger are the same code (Pointer Events, with pointer capture on the grid and `touch-action: none`). The pointer is tracked with `elementFromPoint`, so a finger dragging across cells paints them.

### Keyboard

There is one roving focus: only one cell is in the Tab order, and arrows move inside the grid.

| Key | Action |
|---|---|
| ← → ↑ ↓ | move (wraps around) |
| Space / Enter | toggle the step (plays it when switching on) |
| Shift + ↑ / ↓ | the property chosen above the grid (plays the step) |
| Delete / Backspace | clear the step |

Each cell announces itself to screen readers, for example "Snare step 5, on, velocity soft, plays 50% of the time, 1/8 step late", or "Bass step 1, on, note A".

**How steps look:** a step with a chance below 100% has a paler fill and a dotted top edge. A nudged step has an ink bar on the side it leans to (left = early, right = late). In Chance or Nudge mode, each lit step also shows its value ("50", "+2").

## The knobs (one component, `Knob.jsx`)

| Input | Behaviour |
|---|---|
| Drag **up/down** | 180 px for the full range. Pointer capture means the drag survives leaving the knob |
| **Shift** while dragging | Fine mode: 900 px for the full range |
| **Double-click** | Reset to the default |
| ↑ → / ↓ ← | ±1% (Shift: ±0.25%) |
| Page Up / Page Down | ±10% |
| Home / End | minimum / maximum |
| Value | Shown in a bubble while dragging or keyboard-focused, and hidden otherwise |
| Undo | One drag is one step. A burst of key presses (gaps < 0.7 s) is one step |

It is an ARIA `slider` with `aria-valuetext` (for example "112 bpm", "L40", "61%").

## Pads and keys

| Input | Action |
|---|---|
| Tap a track's name or glyph | Plays its sound on **pointerdown** (not click, which is about 100 ms later on touch) and selects the track (phone panel) |
| `1`–`8` | Play track 1–8 (computer keyboard as pads) and select it |
| `Space` (outside the grid) | Play / stop |
| `Ctrl/Cmd+Z` | Undo |
| `Ctrl/Cmd+Shift+Z`, `Ctrl+Y` | Redo |

## Transport and actions

- **Play/Stop:** the large orange button. It always calls `resume()`, so it can recover a context that was interrupted by the system.
- **Kits:** Dusty, House, Electro, Toy. Each replaces the pattern *and* the sound in one undoable step.
- **Vary:** a new random row for that track, denser on the beats, with random scale notes on melodic tracks. One undo step.
- **Copy share link:** tries the short-link API (2.5 s timeout) and otherwise copies the full 113-character link. The status line says which one you got and how long it is.
- **Export 4 bars:** renders offline and saves `sixteen-<bpm>bpm-<date>.wav`.
- **Clear:** clears every step and keeps the sound. Undoable.

## Patterns, song and echo

| Control | Behaviour |
|---|---|
| **A B C D** | Choose the pattern on screen (empty ones have a dashed border). The sounding pattern has an orange underline. Selecting isn't an undo step |
| **Copy / Paste** | Copy the pattern on screen and paste it over another (Paste is undoable) |
| **Song off/on** | Off: the pattern on screen loops, and switching takes effect at the next bar. On: the chain plays |
| **Chain slots** | Tap a slot to remove it (at least one stays). **+ A** appends the pattern on screen (up to 8) |
| **Echo 1/8 · 1/8. · 1/4** | Delay time as a note value. It follows the tempo |
| **Repeats** | Feedback, shown as "% back" (0–85%). It can't run away |
| **Tone** | A low-pass inside the echo loop. Darker repeats sit further back |
| **Echo knob on each track** | How much of that track goes to the echo |

## Samples

- **Drag an audio file onto a track's row,** or press **Load…** next to the track (on a phone, in the track panel), and that track plays the file instead of its synth voice. The row label shows the file name.
- **Synth** goes back to the built-in sound.
- The status line reports what happened, including when a long file was trimmed or a file couldn't be read.
- Samples are kept in this browser between visits.

## Live recording

1. Press **● Rec**. If the loop isn't playing, it starts.
2. Play pads: tap track names, press keys `1`–`8`, or use MIDI notes. Each hit is placed on the nearest sixteenth of the pattern that is sounding, at a velocity from how hard you hit (MIDI) or "hard" (screen and keys).
3. Press **Rec** again or **Stop** to finish. **One take is one undo step.**

## Export MIDI

**Export MIDI** saves a `.mid` file of the same bars as the audio export: drums on channel 10 (General MIDI), and bass and lead on channels 1 and 2.

## MIDI

Press **Connect MIDI**. The browser asks for permission.

| Input | Action |
|---|---|
| GM drum notes (36 kick, 38/40 snare, 42/44 closed hat, 46 open hat, 39/37 clap, 41–47 toms) | play that voice, with velocity |
| notes 48–55 (C3–G3) | tracks 1–8, for pad grids that start at C3 |
| CC 70–77 | volume of tracks 1–8 |
| CC 7 | master volume |
| MIDI Start / Stop | play / stop |

- **No Web MIDI:** "MIDI is not available in this browser."
- **Device unplugged:** reported, and playback continues.

## The clock switch (Engine panel)

**Look-ahead clock** is the real engine. **setInterval (wrong on purpose)** is the naive sequencer from brief 2.1, kept so that you can *hear* the difference. Watch the Jitter and "Error vs audio clock" figures, then switch tabs and come back. Swing is ignored in that mode, because there is no timer for "a little after the next tick".

## Arriving from a shared link

- A banner reads: *"Someone sent you a beat. Press Play, then change anything."* There is one button (OK), and Play is right below it.
- The link is removed from the address bar after loading, so a reload keeps your edits instead of reloading the original.
- **Damaged link** (truncated or corrupted): *"That link looks damaged or cut off. Your last beat is loaded instead."*
- **Future version:** *"That link was made by a newer version of Sixteen…"*
- **Short link while the API is down:** *"The short-link service did not answer…"*
- **A link pasted into a tab that already has Sixteen open** (only the hash changes): it loads as an undoable change.

## Latency (4.6)

Tap-to-sound has four parts:

1. **Event to handler.** `pointerdown` is used, not `click`, and the context is already running from the first gesture.
2. **Handler to audio.** Voices start at `currentTime + 5 ms`, so the attack ramp isn't truncated.
3. **Inside the graph.** The master limiter (`DynamicsCompressor`) has a fixed 6 ms look-ahead delay. It was measured in AUDIO.md §10.
4. **Audio to ears.** `baseLatency + outputLatency`: 10 + 32 ms in headless Chromium, usually less on a wired desk setup, and far more over Bluetooth.

> **To measure by hand:** record the tap and the speaker together with your phone's microphone and count the milliseconds between the two transients in an audio editor. Write the number here. The target is under 30 ms.

**Bluetooth headphones** add 100–250 ms of output latency. Nothing honest fixes that in a browser: the latency is in the radio link. The playhead accounts for `outputLatency`, so the *lights* stay in time with what you hear, but tapping pads will feel late. The README says so.
