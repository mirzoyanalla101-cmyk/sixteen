# Audio

How Sixteen keeps time and makes sound, with the numbers to back it up.

## 1. Why `setInterval` is the wrong clock

The obvious sequencer has a `setInterval(stepDuration)` that plays a sound on each tick. It fails in three ways you can hear:

1. **Jitter.** `setInterval` promises only "not before". The callback runs when the main thread gets around to it, after layout, React renders, GC pauses and other tasks. A tick that is 4 ms late one step and 1 ms late the next is audible as a stumbling feel, even when the average tempo is right.
2. **Drift.** Each late tick pushes everything after it later. Over two minutes the loop wanders away from the tempo you set.
3. **Hidden tabs.** Browsers clamp main-thread timers in background tabs to once a second or less often (Chrome's "intensive throttling" goes further after 5 minutes). A sixteenth at 120 bpm is 125 ms, so the beat falls apart completely.

The naive version is still in the app: **Engine panel → "setInterval (wrong on purpose)"** (`src/audio/naiveClock.js`). Both clocks record the same statistics.

**Measured in headless Chromium, House kit at 124 bpm, 60 s each, with one 200 ms main-thread block halfway through:**

| Clock | Jitter, step to step (mean / worst) | Error vs audio clock (worst) | Late events |
|---|---|---|---|
| Look-ahead | 0.00 / 0.00 ms | 0.00 ms | 0 |
| Look-ahead + simulated UI load (0–20 ms busy every 50 ms) | 0.00 / 0.00 ms | 0.00 ms | 0 |
| setInterval | 4.43 / **120.97 ms** | 535.75 ms | n/a |
| setInterval + the same UI load | 5.53 / 128.65 ms | 468.81 ms | n/a |

How to read it:

- **Jitter** is how uneven consecutive steps are. Around 5 ms on average is clearly audible on a hi-hat line. The worst case of about 121 ms is one whole step (121 ms at 124 bpm): around the 200 ms block, the timer dropped or bunched a tick, and you hear it as a stumble.
- **Error vs audio clock** grows steadily, to about 0.5 s after a minute. That is *drift*: `setInterval` runs on the system clock, and the sound card's clock runs at a slightly different rate. (Headless Chromium's fake audio device exaggerates this to about 0.9%; real hardware drifts less, but never zero.) The look-ahead clock can't drift relative to the audio, because the audio clock is the only clock it uses.

> **To do by hand (2.1):** switch the clock, listen for 30 s and for 2 min, switch to another tab and come back, and write what you *heard* here. The numbers above don't replace hearing it.

## 2. The two clocks

| Clock | Source | Properties | Allowed to decide *when* a sound plays? |
|---|---|---|---|
| Main thread | `performance.now()`, timers, `requestAnimationFrame` | approximate, interruptible, throttled when hidden | **No** |
| Audio | `AudioContext.currentTime` | counts rendered samples; advances evenly on the audio thread | **Yes, always** |

The main thread's only job is to **book sounds ahead of time** on the audio clock. Once a voice is started with `osc.start(t)`, it starts at sample `t × sampleRate` whatever the main thread is doing.

## 3. The look-ahead scheduler (`src/audio/scheduler.js`)

```
every TICK_MS (25 ms), woken by a Web Worker:
  while nextStepTime < ctx.currentTime + LOOKAHEAD (300 ms):
      book every voice on this step at nextStepTime (+ swing)
      nextStepTime += stepDuration
```

### The two numbers

| | Value | Why |
|---|---|---|
| Wake interval | **25 ms** | Frequent enough that the window is topped up roughly 12 times per window, and cheap: a tick that books nothing costs microseconds. |
| Look-ahead | **300 ms** | Must cover the longest main-thread stall we promise to survive (**200 ms**), plus one late tick (25 ms), plus slack. The usual 100 ms window would *not* survive the 200 ms block test. |

**The trade-off.** Anything booked can't change. So:

- A **tempo change** is heard within about 300 ms. Booked steps keep the old spacing (decision in DECISIONS.md).
- **Tone and decay** knob moves reach new hits within about 300 ms. **Volume, pan and master** are graph parameters and change immediately (15 ms glide).
- A **step switched on** inside the window would wait a loop. `scheduler.patch()` books just the new voice at the time already planned, so tapping a step right before it plays still sounds.
- A **step switched off** inside the window plays once more. That is accepted and documented.

### What wakes the loop (2.4)

The ticks come from a **Web Worker** created from a Blob. Its `setInterval` isn't throttled like a background tab's main-thread timers. If workers are blocked (for example by a CSP), it falls back to main-thread `setInterval`. The Engine panel shows which one is active. As insurance, the look-ahead widens to **1 s while the tab is hidden**.

## 4. The playhead follows the audio (2.5)

The UI never tells the audio which step it is on. Each booked step is pushed onto a queue as `{step, time}`. On every animation frame, `audibleStep()` drops entries whose time has passed `ctx.currentTime − ctx.outputLatency` and returns the newest one. `outputLatency` matters: it is the time between a sample being rendered and reaching the speakers (32 ms in headless Chromium, often more with Bluetooth).

The result is written to **one** attribute, `data-step`, on the grid, and 16 CSS rules light the column. React doesn't re-render at 60 fps.

## 5. Swing (2.7)

Every second sixteenth is delayed:

```
offset = (swing / 50 − 1) × stepDuration      (odd steps only)
```

- 50% → offset 0: straight.
- 66.7% → the first sixteenth of each pair takes 2/3 of the pair: a triplet shuffle.
- 75% → a dotted-eighth/sixteenth feel, which is the maximum.

The range is 50–75%. Above 75% the late note collides with the next pair.

> **To do by ear:** 50% straight, 65% shuffle. If it doesn't feel right, the maths is wrong.

## 6. Measurements (2.8)

The scheduler instruments itself (Engine panel → "Steps booked / Tightest headroom / Late events / Clock drift"):

- **Headroom:** how far in the future each step was booked. Negative means late.
- **Late events:** steps whose planned time had already passed when booked. These are played immediately, so they are the only possible source of timing error.
- **Clock drift:** the accumulated floating-point difference between `next += dur` and the ideal `start + n × dur`.

Note that the booked time *is* the audio time. `start(t)` is sample-accurate, so a step that isn't late has a timing error of at most half a sample (±0.01 ms at 48 kHz). The offline check below confirms this on rendered audio.

**Results (headless Chromium 1.63, Linux container, 90 bpm, worker ticks):**

| Test | Steps booked | Late events | Tightest headroom | Notes |
|---|---|---|---|---|
| 10 minutes of continuous playback | 3,603 (= 360/min, exactly 90 bpm × 4) | **0** | n/a | one 200 ms block at minute 5 |
| 6 × 200 ms main-thread blocks | 103 | **0** | 97.4 ms | the window still had about 97 ms of booked audio when the thread came back |
| CPU throttled 6× + 6 × 200 ms blocks | 105 | **0** | 89.4 ms | stands in for "a slow laptop with twelve tabs" (8.3) |
| 6 × **400 ms** blocks (beyond spec) | 111 | 4 | **−69.7 ms** | where it breaks: 400 − 300 − 25 ≈ 75 ms late, as predicted |

- **Cumulative drift:** under 1 ns after 10 minutes (shown as 0.000 µs). Doubles accumulate about 10⁻¹⁶ s per step, and 3,600 steps is nothing. Drift doesn't grow over time.
- **Worst-case scheduling error in normal use:** 0 late events, so every step starts on its planned sample.
- **JS heap after forced GC:** 9.54 MB at minute 0 and 9.54 MB at minute 10. It is flat, so voices are being released.

> These numbers come from a headless browser in a container. **Re-run them on a real desk machine and a phone** (open Engine, play for 10 minutes, press "Block main thread 200 ms" a few times) and replace this table.

## 7. The sounds (`drums.js`, `melodic.js`)

Every voice is a function `(ctx, out, time, amp, params, note, voiceState)`. It never touches a global context, which is what lets the same code run live and offline (6.1).

| Voice | Recipe |
|---|---|
| Kick | sine, pitch falls 90–320 Hz → 38–62 Hz in 50–100 ms; amplitude decay 0.12–1 s |
| Snare | triangle body 150–320 Hz (90 ms) + white noise through a high-pass at 0.7–4 kHz |
| Closed hat | noise → high-pass at 5–11 kHz → +6 dB peak at 8–13 kHz; 20–120 ms |
| Open hat | the same, 0.18–1.1 s, and **choked** by any later hat |
| Clap | noise → band-pass at 0.7–2.4 kHz; three 11 ms bursts, then a tail |
| Tom | sine 80–260 Hz with a short downward pitch bend |
| Bass | saw through a resonant low-pass whose cutoff drops after the attack; A1 root |
| Lead | two saws detuned ±7 cents through a low-pass; A3 root |

- **Noise:** Web Audio has no noise node. One second of white noise is generated into an `AudioBuffer` and looped. The generator is a seeded LCG, so exports are bit-for-bit repeatable.
- **Knob curves:** Tone maps exponentially (`lo × (hi/lo)^v`). A linear filter knob would spend most of its travel in the top octave. Volume is squared before it becomes a gain.
- **Choke group:** the open hat runs through its own `choke` gain. A later hat sets that gain toward 0 with a 6 ms time constant, so there is no `cancelScheduledValues` and no click.

## 8. The graph and memory (3.6)

```
voice nodes (new per hit)            persistent (built once)
osc/noise → filter → env gain ─┐
                               ├→ track gain ×8 → panner ×8 → master gain → limiter → destination
                               ┘                                                   └→ analyser (meter)
```

Oscillators and buffer sources are one-shot, so every hit creates a few nodes. Each voice sets `onended` on its source to **disconnect every node of that voice**, which leaves them unreachable and collectable.

> **To verify by hand:** DevTools → Memory, and `chrome://media-internals` or the Web Audio inspector for the live node count. Play for 5 minutes. The node count should stay flat at around (persistent nodes + voices currently ringing).

The JS heap measured above stays flat over 10 minutes.

## 8a. Chance and nudge (stretch goal 1)

- **Booking:** each voice of a step rolls its chance when the step is booked and adds `nudge × stepDuration / 8` to its time. A negative nudge can ask for a time before "now" (only possible on the very first step after Play), and is then played immediately.
- **Measured in an export** (120 bpm, so one eighth of a step is 15.6 ms; the times include the limiter's constant 6.1 ms delay):

| Nudge | Expected | First sound after the grid |
|---|---|---|
| 0 | 0 ms | +6.12 ms |
| +2 | +31.25 ms | +37.37 ms (31.25 + 6.12) |
| −2 | −31.25 ms | −25.12 ms (−31.25 + 6.12) |
| +3 | +46.88 ms | +52.99 ms (46.88 + 6.12) |

- **Chance at 50% on 64 steps:** 33 played. Two exports of the same beat were **bit-identical** (seeded chance and seeded noise).

## 8b. Echo (phase 7.1, `src/audio/delay.js`)

```
track → panner ─(send gain)→ input → DelayNode → low-pass ─┬→ wet → master
                                       ^                    │
                                       └── feedback gain ◄──┘
```

- **A cycle in a Web Audio graph is only allowed through a `DelayNode`.**
- **Each trip round the loop multiplies the echo by the feedback gain.** At 1.0 it never decays; above 1.0 it grows every repeat until the limiter (or your ears) gives up. So the knob is capped at **0.85**.
- **The loop's low-pass** is set to Q = −3.01 dB (Butterworth). In Web Audio, a low-pass Q is in dB, and a positive value adds a resonant peak that could push loop gain above the knob's value at the cutoff frequency.
- **Measured:** with the knob at maximum and every send at maximum, the tail decays by a factor of **0.842 per repeat** on average (worst 0.866, which is the noise peaks). Over the 8-second tail it falls from 0.083 to 0.006 peak, which is −23 dB in 15 repeats. I measured it with the master turned down, so that the limiter wasn't masking the decay.
- **The export's tail** is sized from the feedback: log(0.001) / log(gain) repeats × delay time, capped at 8 s.

## 8c. Samples (7.3, `src/audio/samples.js`)

- **Decoding:** `decodeAudioData` resamples the file to the context's sample rate.
- **Trimming:** leading silence below −60 dB is skipped (up to 0.5 s), so the hit lands on the step and not 80 ms after it. Then at most 6 s and 2 channels are copied into a new `AudioBuffer`.
- **The voice:** an `AudioBufferSourceNode`. Tone sets `playbackRate` = 2^(semitones/12): pitch and speed change together, exactly as on an old sampler. Decay sets how long it plays. The gain ramps in over 2 ms and fades out at the cut, so a sample cut mid-wave doesn't click.
- **Offline export:** `AudioBuffer`s aren't tied to a context, so the same buffer plays in the offline export.

## 8d. Live recording timing (stretch 4)

When a pad is hit, "now" for quantising is `ctx.currentTime − outputLatency`: the moment the sound you are playing along with reaches your ears. The hit is matched to the nearest step in the scheduler's queue, which holds the steps just heard and the next 300 ms booked. If that step is still ahead, its booking is updated silently, so the hit isn't heard twice. With Bluetooth headphones, `outputLatency` is the browser's estimate, so recorded hits can land early or late by the error in that estimate.

## 9. Clipping (3.8)

Eight tracks at full velocity sum above 0 dBFS. A `DynamicsCompressor` on the master works as a limiter: threshold −6 dB, ratio 14:1, knee 4 dB, attack 2 ms, release 150 ms. It leaves normal levels alone and squashes peaks. A gentle limiter changes the sound less than hard digital clipping does, and default levels leave headroom so that it rarely engages. The meter turns orange above −0.3 dBFS.

## 10. Export (phase 6)

- **Offline render:** `OfflineAudioContext(2, frames, sampleRate)`, the same `buildGraph()` and the same voices. It renders 4 bars plus a 2 s tail, faster than real time, can't glitch, and is deterministic.
- **WAV:** written by hand in `src/export/wav.js`, with the header layout commented byte by byte. It is 16-bit PCM, stereo, at the live context's rate.
- **Download:** a Blob, an object URL, a click, then `revokeObjectURL`. Inside the Claude artifact viewer, `.wav` downloads aren't allowed, so the same bytes go out in a hand-written stored `.zip`.

**Offline timing check** (120 bpm, rendered at 44.1 kHz, first non-silent sample of each hit compared with its planned sample):

| Pattern | Offset from the planned sample | Spread |
|---|---|---|
| kick on every beat | +270 to +279 samples | 9 samples (0.2 ms) |
| closed hat on every step, swing 67% | +265 to +274 samples | 9 samples (0.2 ms) |

- **The constant ~265-sample (6 ms) offset is the `DynamicsCompressor`'s built-in look-ahead delay.** It applies live too, so it adds 6 ms to tap-to-sound. That is worth knowing, and it's the price of the limiter.
- **The 0.2 ms spread** is the detection method: the first sample to reach ±1 LSB depends on the waveform's phase and level. It isn't scheduling error.
- **Measured swing at 67%:** long gap 167.4 ms, short gap 82.5 ms (ideal 167.5 / 82.5).
- **Render time for 4 bars plus tail:** 54–330 ms in headless Chromium, comfortably under a second.
- **Offline pre-roll:** in a fresh `OfflineAudioContext` the limiter starts cold and squashed the first hit by about 11 dB (peak 0.25 against 0.95 for later hits). The export now renders 250 ms of silence first and trims it, and the first hit matches the rest (0.187 against 0.173–0.195).
