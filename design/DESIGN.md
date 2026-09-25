# Science Terminal design system

## What this is, in plain words

Science Terminal is the place where Surya learns how spacecraft parts work, by looking at them, grabbing them, and talking to live 3D models. This file is the written rulebook for how it should look and behave: the colors, text sizes, spacing, motion, the look of the 3D models, and how every control behaves.

The main rule: **the 3D model fills the screen, and everything else is small, floating, and fades away** when you stop moving the mouse. That keeps the model easy to read later on a wall projector.

The full visual version of this rulebook, with a working 3D ion thruster you can drag and tour, is the page `science-terminal-design-system.html` in this same folder. It is also published at https://claude.ai/artifact/3GQaaC6YWWhmnoMgnsxMCU. Where the two ever disagree, the page wins, because it is what was tested.

Second version, 24 September 2026. Surya has made the three open decisions (see section 9): two are kept as they were, and one changed, so big screens can now show two views at once. There is one design here on purpose. Different versions to compare come later.

The files that come with this rulebook:

| File | What is in it |
|---|---|
| `DESIGN.md` | This rulebook, in words. |
| `tokens.css` | Every color, size, space, corner, shadow, timing and screen width as a CSS variable. Dark is the main look; light is the alternative. |
| `tokens.json` | The same values in the standard design tokens JSON format, for tools that read tokens. |
| `scene-look.js` | Every value that sets the look of the 3D stage: materials, lights, glow, particles, the beam and the faint previous beam, labels, and small helper functions. |
| `science-terminal-design-system.html` | The visual rulebook with a working 3D ion thruster. The reference to copy from. |
| `CODEX-HANDOFF.md` | A ready-to-paste message for the coding agent that builds the real app. |

---

## 1. Color

There are two groups of colors, and they never mix.

- **Interface colors** say "you can touch this."
- **Physics colors** say what a thing is. Ions are always blue, neutral gas is always amber, and electrical power is always violet.

The stage (the dark area behind the 3D model) is **always dark, even in the light theme**, because glowing plasma can only be seen against dark.

| Name | Dark theme (main) | Light theme | Used for |
|---|---|---|---|
| Stage | `#070D0F` | same | Behind the 3D model. Never changes with the theme. |
| Ground | `#0B1214` | `#F2F4F1` | The page and panels outside the stage. |
| Raised | `#101A1D` | `#FFFFFF` | Cards and tables outside the stage. |
| Text | `#E6EDE9` | `#14201D` | Main text. |
| Quiet text | `#A3B3AF` | `#4B5C58` | Explanations and secondary lines. |
| Faint text | `#6C7C79` | `#7A8985` | Labels, units, and the "before" value in a change. |
| Sage (interface) | `#A6D4BC` | `#2E7556` | Anything you can press or grab, the current choice, and the result number. |
| Ion blue | `#6FB5FF` | `#1C6BCB` | Ions, the beam, exhaust speed, and the graph curve. |
| Gas amber | `#E8B27A` | `#A5611C` | Neutral xenon gas before it is turned into ions. |
| Power violet | `#B3A2FF` | `#5E4BCF` | Electrical power, the power dial, and power numbers. |
| Electron white | `#E8F0FF` | `#3A4660` | Electrons, from the neutralizer and inside the chamber. |
| Good / warning / problem | `#86D3A2` / `#EDC36A` / `#EE8A78` | `#2F8A55` / `#A87A12` / `#C0452F` | Only for status: a job finished, a limit is near, or something failed. Never decoration. |
| Glass | `rgba(12,20,23,.62)` | `rgba(255,255,255,.72)` | Floating controls. On the stage, always the dark value. |

**Rule:** if a color appears on the model, it stands for a physical thing. Never paint a button ion blue or a label amber just because it looks nice.

## 2. Text

There are two typefaces inside the product, and both are free from Google Fonts:

- **Onest** for words. It stays clear from projector distance.
- **IBM Plex Mono** for every number, unit and path. Its digits all have the same width, so a changing value does not jiggle.

A third typeface, **Instrument Serif**, appears only in documents like the design page, never on the stage.

| Role | Face and size | Example |
|---|---|---|
| Subtitle | Onest 500, 27px on a laptop, grows with the stage, never under 18px | Thrust fell from 80 to 40 millinewtons. |
| Big number | Plex Mono 500, 19px, equal-width digits | 80 ▸ 40 mN |
| Card title | Onest 600, 15px | Accelerating grids |
| Body | Onest 400, 13–14px, line height 1.45 | Two plates full of holes... |
| Label | Plex Mono 500, 10.5–11px, capitals, letter spacing 0.08em | EXHAUST SPEED |
| Path | Plex Mono 400, 12px | Spacecraft › Propulsion › Ion thruster › Grids |
| Document heading | Instrument Serif, 32–72px, documents only | Why faster exhaust gives less thrust |

**Rules:**

- On a projector, nothing that must be read is smaller than 13px at 1080p.
- Subtitles are the largest text on screen, because they carry the explanation.
- Numbers always show their unit, in a quieter tone.

## 3. Spacing, corners, glass and shadow

- **Spacing** moves in 4-pixel steps: 4, 8, 12, 16, 24, 32, 48, 64. Floating controls sit 16px from the stage edge.
- **Corners** get rounder as things get bigger: 6px for chips, 10px for cards, 14px for panels, and fully round for bars.
- **Glass** comes in three heights only. The higher something floats, the more it blurs what is behind it and the stronger its shadow.

| Height | What sits there | Look |
|---|---|---|
| 1, floating controls | Voice bar, tour player, numbers strip, lens rail, path | 62% dark glass, 14px blur, soft shadow `0 8px 24px rgba(0,0,0,.34)` |
| 2, attached cards | Part cards and lens cards attached to the model | 90% glass, 20px blur, deeper shadow `0 14px 40px rgba(0,0,0,.45)` |
| 3, panels | The flat explanation panel and the conversation history | Same glass, largest shadow |

Nothing on the stage is fully solid, so the model always shows faintly through.

## 4. Motion

Motion has one job: to help the eye follow what changed. The interface gets out of the way quickly. The model moves slowly enough to watch.

| What moves | How long | Curve | Rule |
|---|---|---|---|
| Controls hide when you stop moving | after 4 s, fade over 0.7 s | ease in | During a tour, after 2.5 s. Subtitles, part cards and open panels never hide. The pointer hides too. |
| Controls come back | 0.16 s | ease out | Any mouse move, touch or key brings everything back at once. |
| Part card attaches | 0.18 s fade | ease out | The leader line follows every frame, so the card never lags when the model turns. |
| Flat panel slides in | 0.42 s | `cubic-bezier(.2,.8,.2,1)` | The 3D view shifts sideways at the same time, so the model stays visible. |
| Tour camera move | 1.2–2.6 s, never under 1.2 s | ease in and out | One move per sentence. The horizon never rolls or tilts. |
| Tour value change | about 3 s | ease in and out | Slow enough to watch the beam stretch and the number count. |
| Faint previous beam | stays 12 s after a change, then fades over 1.5 s | even speed | A new change replaces it with the new starting point. |
| Subtitle line | 0.35 s fade | even speed | The whole line appears at once. No word-by-word typing. |
| Reduced motion setting | camera cuts with a 0.2 s fade | none | If the computer asks for less motion, camera flights become cuts and pulsing stops. |

Nothing on the interface bounces.

## 5. How the 3D model should look

The goal is a well-lit engineering model in a dark lab: real-looking metal, a few glowing things that matter, and nothing glowing that does not.

### Materials

| Material | Base color | Metalness / roughness | Where |
|---|---|---|---|
| Machined steel | `#959EA2` | 1.0 / 0.40, thin clear coat | Chamber shell, flanges, bolts |
| Tank steel | `#7C8588` | 1.0 / 0.52 | Xenon tank (rougher, so its big curve does not flare) |
| Molybdenum grid | `#9EA4A7` | 1.0 / 0.42 | Screen grid (the inner one) |
| Carbon grid | `#3C4144` | 0.3 / 0.6 | Accelerator grid (the outer one) |
| Dark anodized metal | `#28323A` | 0.6 / 0.45 | Power unit case, mounts, inner lining |
| Ceramic | `#C9C3B6` | 0.0 / 0.60 | Insulators and spacers between the grids |
| Copper | `#C98A4B` | 1.0 / 0.35 | Power cables and connectors |

Metal gets its look from reflections, not its base color, so every scene needs environment lighting. A part under the pointer gains a faint sage tint, and the selected part keeps a fainter one. When you choose "Show only this", the other parts drop to 12% opacity.

### Lighting

- **Environment light** from a soft studio room, at low strength (0.32), for believable metal.
- **Key light**, warm white, high and to the front left.
- **Rim light**, cool blue, from behind on the right, so edges separate from the dark stage.
- **Two glowing light sources**: the plasma inside the chamber and the beam exit. Both get brighter with power.

### Glow

- Only things that give off light glow: the plasma, the beam, the electrons and the grab handles. Metal never glows.
- Settings: strength 0.8, spread 0.55, and only above 90% brightness. That keeps reflections on metal sharp.
- Beam brightness follows the ion flow, so a faster, thinner beam really looks dimmer.

### Particles and the faint previous beam

- **Ions:** blue dots with a short tail. Faster ions get a longer tail.
- **Electrons:** tiny white points, quick and jittery.
- **Neutral gas:** soft amber dots that drift slowly, with no tails.
- **Faint previous beam:** when a value changes, the old beam stays as a dashed outline at about half brightness, with a small "before" tag. The readout shows the move as "80 ▸ 40 mN", with the old value faint and the new value bright.

### Labels and leader lines

- A 1px line runs from a small ringed dot on the part to the label.
- Plain labels use quiet grey. A label belonging to a pinned card uses sage.
- Labels are ordinary page text, not 3D text, so they stay sharp at any size. Their positions are worked out again every frame.

### What a live browser model can and cannot match

The concept image is a still picture made slowly, ahead of time. The live model is drawn fresh about 60 times a second from simple shapes.

| Quality | Live model now | Concept image | What would close the gap |
|---|---|---|---|
| Metal that looks real | Good | Excellent | Brushed-metal texture sets and a proper studio lighting image |
| Fine detail (bolts, welds, wiring) | Rough | Rich | Real 3D model files (GLB format), made in Blender or adapted from NASA's public 3D models |
| Soft shadows, darkening where parts meet | Only a painted shadow under the model | Full | Real shadows from the key light plus a darkening effect where parts touch, or both built into the model files |
| Glowing plasma and beam | Good | Good, with light scattering | A volume effect for the plasma |
| The small holes in the grids | Acceptable, some shimmer at a distance | Perfect | Better edge smoothing, and a flat grid picture instead of real holes at a distance |
| Blurred background | None | Slight | Add it only during tours, because it hurts clarity while grabbing |
| Changing live with the physics | Yes | No | Nothing to close. This is why the live model wins. |

Order of work, biggest improvement first: real model files; then texture sets and a studio lighting image; then shadows and the darkening where parts meet; then the plasma volume effect. For a 4K projector, draw at three quarters of full size and let the display scale it up.

## 6. The physics in the reference screen

The live thruster uses real formulas, so every number on screen can be checked by hand.

- **Thrust** = 2 × efficiency × power ÷ exhaust speed
- At 2 kW and 60% efficiency, 30 km/s gives **80 mN**, and 60 km/s gives **40 mN**.
- The voltage needed between the grids is the xenon ion mass × exhaust speed² ÷ (2 × the electron charge). At 30 km/s that is about 613 V; at 60 km/s about 2,449 V.

## 7. Every control and when to use it

Each control is shown on the page in five states: **idle**, **pointer over it**, **active**, **can't be used**, and **waiting**.

| Control | Use it for | Where |
|---|---|---|
| Voice bar | Every question and command. The only control always on screen. | Bottom center |
| Subtitles | Every spoken answer and tour sentence. Two lines at most, never chat bubbles. | Over the stage, above the voice bar |
| Conversation history | Only when asked for, from the clock button. Closes with Escape. | Slides in from the left |
| Part card | When a part is tapped: name, its one job, one live number, and a "Why?" button. One card at a time, except on big screens, where the pin button ("Keep open") lets a second card open next to it (see section 9). | Attached to the part by a leader line |
| Grab handles (beam tip, power dial) | When a physical quantity has a natural place on the model. | On the model |
| Before-and-after readout | Whenever a value changes, from any cause. The old value stays visible. | At the beam tip and in the numbers |
| Numbers strip | A backup for grabbing: exact values, keyboard control and accessibility. "Adjust" opens sliders. | Bottom right |
| Tour player | Guided explanations. Touching the model or pressing "Take over" pauses the tour and gives you control. | Bottom left |
| Path and spacecraft outline | Knowing where you are and moving between systems. | Top left |
| Lens rail | Changing how you look at the same model: Parts, Flow, Forces, Equation, Cost and economics. One at a time on small screens; up to two on big screens, added with the small "+" next to a view button (see section 9). | Right edge |
| Background job notices | Work that happens while you keep exploring. Never takes focus or makes a sound. | Top right |
| Timeline and live graphs | Simulations that run over time (for later). | Takes the voice bar's place |
| Flat explanation panel | Only when a flat view explains something the 3D model can't: a graph that draws itself, a step-by-step working, a simple diagram, or two things side by side. | Slides in from the right. The 3D view shifts left, so the model stays visible. |

## 8. Screen sizes

The pieces rearrange based on the **stage's** width, not the window's, so the rules still hold inside a smaller frame. There are three widths that matter, all stored in `tokens.css`:

| Stage width | What changes |
|---|---|
| 520px or less (phone) | Controls stack at the bottom (numbers, tour, voice). The view buttons stay on the right, and the spacecraft drawing moves into the path. 16px margin on each side; the page never scrolls sideways. |
| 760px or less (narrow) | The flat explanation panel rises from the bottom instead of sliding in from the right. |
| 1024px or more (big screen: laptop and projector) | Two views and two part cards are allowed at once. Below this width, only one of each. |

- **Laptop:** one row at the bottom with the tour player, voice bar and numbers. Everything hides after 4 seconds without movement.
- **Projector (the main future target):** controls stay hidden almost all the time. Only the path, subtitles and voice bar come back. Subtitles grow with the stage.
- **Phone:** one view and one card only. The "+" and the pin button are not shown.

## 9. Three decisions, made

Decided by Surya, 24 September 2026.

1. **Confirmed: colors mean physics, and the stage is always dark.** Blue means ions and only ions; amber means neutral gas; violet means electrical power; sage is the only interface color. The page itself can switch to light, but the 3D stage never does.
2. **Confirmed: touching the model takes over from a tour.** Grabbing the beam or turning the model pauses the tour and gives you control. Pressing play again replays the current chapter of the tour from its start.
3. **Changed: two views at once, on big screens only.** When the stage is 1024px wide or more (laptop and projector), you can show two views together, for example Forces and Equation, and keep two part cards open. On phones and anything narrower than 1024px, it stays one view and one card at a time.

### How two views work

- **Adding a second view.** Hovering a view button on a big screen shows a small "+" at its left edge. Clicking the "+" adds that view as the second one. Holding Shift while clicking a view button does the same. A plain click on a view button still switches to just that one view, exactly as before.
- **Removing it.** Three ways: click the added view's button again; click the "×" on the small strip at the top of the stage that says "Showing Flow and Forces"; or plainly click any view button to go back to one view. The strip only appears while two views are showing.
- **Which is which.** The first view is at full strength and its button is filled. The added view's button has a dashed edge, and its labels are slightly faded (80% strength).
- **Keeping it tidy.** Never more than two views. The first view's labels are placed first. The added view's labels try up to eight positions around their point and are hidden rather than allowed to cover anything. Flat view cards (the equation, the costs) take whichever spot overlaps the least. If both views would draw the same thing, it is drawn once.
- **Two part cards.** On a big screen, the pin button on an open part card ("Keep open") keeps it on screen. Tapping another part then opens a second card with a dashed edge, both joined to their parts by leader lines. Without the pin, tapping another part simply moves the one card. Closing the first card moves the second one up into its place. Escape closes the second card first. Turning the pin off closes the second card.
- **Getting smaller.** If the stage shrinks below 1024px (a window is resized, or the page moves to a phone), the added view and the second card are dropped automatically, and the "+" and pin disappear. Nothing else changes.
- **Tours.** Starting a tour clears back to one view and no cards, because the tour decides what to show.

## 10. Technical notes for whoever builds it next

- The reference page loads Three.js 0.169.0 from cdn.jsdelivr.net. The real app installs Three.js 0.186.0 through npm; `scene-look.js` works with both (tested on both). It uses the orbit camera controls, a studio-room environment light, a glow effect (UnrealBloomPass), and ACES color mapping.
- The design page itself is one self-contained HTML file with no build step.
- Dark colors are the default. In `tokens.css`, light colors switch on only when `data-theme="light"` is set on the page, never from the computer's own setting, so dark stays the main look. The reference page also follows the computer's light setting, for easier reading of the rulebook. The stage colors never change.

## How to build from this

This section is for a coding agent building the real Science Terminal.

**Which file holds what.**

- Colors, text sizes, spacing, corners, shadows, timings, opacities and screen widths: `tokens.css` (and the same values in `tokens.json`). Link `tokens.css` once and use the variables everywhere.
- Everything about the 3D look: `scene-look.js`. Import it; do not copy numbers out of it.
- How each control behaves, and why: this file.
- What it should look like when done: `science-terminal-design-system.html`. Open it in a browser and compare side by side. Where this file and the page disagree, the page wins.

**Rules that cannot bend.**

1. A color on the 3D model means a physical thing. Blue is ions only, amber is neutral gas only, violet is electrical power only, sage is the interface only.
2. The 3D stage is always dark, whatever the page theme.
3. The 3D model fills the screen. Every other control is small, floats over the model, and hides after 4 seconds without movement. Only the voice bar always stays.
4. No raw color, size or timing values in the interface code. Use the variables in `tokens.css` and the values in `scene-look.js`. If a value is missing, add it to the token files first.
5. Labels and cards on the model are HTML placed over the canvas every frame, never 3D text.
6. Every number shown comes from the real physics formula in the app's model code, never from a made-up table.
7. One view and one part card below a 1024px-wide stage; at most two of each at 1024px or more. The width is measured on the stage, not the window.
8. Touching the model during a tour pauses the tour and hands over control.
9. When the computer asks for reduced motion, camera moves become short fades and nothing loops.

**Order to build in.** Finish and check each step before starting the next.

1. Tokens and the 3D look: link `tokens.css`, switch the scene to `scene-look.js` (materials, lights, glow, particles).
2. The stage and floating controls: the model fills the screen; path, voice bar, numbers strip, view buttons and tour player float over it and hide when idle.
3. Pinned part cards, dragging the beam tip to change exhaust speed, and the faint previous beam that shows the value before the change.
4. Guided tours, with subtitles and the take-over behavior.
5. The flat explanation panel with a live graph (the second panel next to the stage).
6. Two views and two part cards on big screens, as described in section 9.

### Detail and answer placement

Only one detail surface is open at a time. Reserve real scene space beside it on desktop and above it on a phone; keep a leader attached to a selected part. The answer sits above the measured bottom controls, outside the detail region. Show an exact opening sentence at body size only if it fits two complete lines, with a button to read the full conversation. If that sentence cannot fit, show the button alone. Never clip a paragraph into a subtitle or rewrite it into an unverified summary. Closing details restores the full model stage.
