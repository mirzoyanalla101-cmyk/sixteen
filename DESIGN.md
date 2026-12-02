# Design

## 4.1 Temperament

**I'm channelling a Braun desk unit from the 1960s (think Dieter Rams' radios and the T3), with a mixing desk's colour-coded channel strips.** The housing is a warm grey, the controls are quiet and round, and colour is spent on exactly two things: the one button you must find (**Play**, in orange) and the eight channels. Nothing glows, nothing is skeuomorphic metal, and there is no LED font. A sixteen-step box is a small, precise tool for repeating a gesture, and Braun's restraint says the same thing: *this does one job and does it exactly*.

### What I rejected, and why

| Default | Why not |
|---|---|
| Near-black body, neon green/cyan, glowing borders | It's the genre's uniform, and it says "plugin", not "instrument". Glow also blurs the five cell states together. |
| Brushed metal and screws | Decoration pretending to be hardware. It costs pixels and contrast. |
| LED or segment display font | It is hard to read at 13 px and has no lowercase. Numbers here are read, not admired. |
| Rotary knob tracking (drag in a circle) | It is imprecise on a trackpad and impossible on touch. We use vertical drag, like hardware editors do. |
| A spectrum analyser | Mostly decoration. A peak meter tells you something you can act on (4.9). |

### Rejection pass (from earlier briefs)

- **No gradients as decoration.** The only gradient is the stripe on open-hat steps, and it carries information.
- **No shadows except the housing and the Play button's "key travel".**
- **No icons where a word fits:** Undo, Redo, Copy share link, Export 4 bars.
- **One accent colour.** Orange appears on Play, the meter's warning state and warning messages. Nowhere else.
- **Type:** Archivo (a grotesque with sturdy numerals), at four sizes: 22 / 15 / 13 / 12 px. Tabular numerals are on throughout, so values don't jitter while a knob turns.

## 4.2 Colour as information

The eight tracks use the **Okabe–Ito palette**, which was designed to stay distinguishable for the common forms of colour blindness. I adjusted it for a light housing: the black became warm ink (#2b2824), and the open hat is a darker yellow (#C9B400) so its fill reads on light grey.

| Track | Colour | Glyph | Extra cue |
|---|---|---|---|
| Kick | #2b2824 | ● | |
| Snare | #D55E00 | ▲ | |
| Closed hat | #E69F00 | ■ | |
| Open hat | #C9B400 | □ | **striped fill** |
| Clap | #CC79A7 | ✱ | |
| Tom | #009E73 | ◆ | |
| Bass | #0072B2 | ♩ | note letter on each step |
| Lead | #56B4E9 | ♪ | note letter on each step |

### Colour-blindness check

I simulated each palette with the Machado 2009 matrices (full severity) and measured the closest pair in CIELAB (ΔE76; roughly, under 10 is hard to tell apart side by side):

| Vision | Closest pairs |
|---|---|
| typical | closed/open hat 24, bass/lead 26 |
| protanopia | **closed/open hat 6**, clap/lead 21 |
| deuteranopia | **closed/open hat 2**, clap/tom 18 |
| tritanopia | tom/lead 16, tom/bass 17 |

The two hats collapse under red–green colour blindness. I kept them a family on purpose (they are related sounds), so **colour is never the only difference**:

- every track has a distinct glyph and a text label,
- the open hat's steps are **striped** while the closed hat's are solid,
- rows are always in the same order.

> **To do by hand:** also check with a real simulator (Chrome DevTools → Rendering → Emulate vision deficiencies) and paste a screenshot here.

## 4.4 The step: five states on one square

| State | How it reads |
|---|---|
| off | flat housing grey. Beats 2 and 4 are a shade darker, so groups of four are visible |
| on | filled with the track colour. **The fill height is the velocity** (38% / 68% / 100%), so it is legible without colour |
| on and sounding | an ink ring around the column, plus an inner housing-coloured ring on lit steps |
| hovered (off) | outline in the track colour at 55% |
| focused (keyboard) | 2 px ink outline, offset |

Melodic steps are always full and show their **note letter** instead of a velocity height.

Two more marks layer on top without needing colour: **chance < 100%** gives a 50% fill with a dotted top edge, and **nudge** gives a 3 px ink bar on the left (early) or the right (late) edge. The playhead ring takes priority while its column sounds.

## 4.8 Motion

- **The playhead** is the only motion that carries information, so it is exempt from every rule and is kept under reduced motion.
- **Everything else** is 120–150 ms (button backgrounds, the knob value bubble) or nothing.
- `prefers-reduced-motion: reduce` removes all transitions and keeps the playhead.

## 4.10 Three sizes

| Width | Layout |
|---|---|
| Desk (> 760 px) | Everything at once: transport strip, 8 rows × (label, 16 steps, 4 knobs, Vary). |
| Tablet (760–1100 px) | The same layout. Steps shrink to around 30 px, and the transport wraps onto two lines. |
| Phone (≤ 760 px) | **A different design, not a squeeze.** Each track wraps its 16 steps onto **two lines of 8** (about 35 px squares, large enough for a finger). Labels shrink to the glyph. The 32 knobs move into **one panel** that shows the selected track's four knobs. You select a track by tapping its glyph, which also plays it. |

## 4.9 Meter

A peak meter on the master, read from an `AnalyserNode` on each animation frame and written straight to the DOM, so React never re-renders for it. It is green in normal use and orange near clipping. There is no spectrum analyser, deliberately.
