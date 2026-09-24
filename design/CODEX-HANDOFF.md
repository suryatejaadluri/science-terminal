# Message for Codex: restyle and extend Science Terminal

## What this is, in plain words

This is a ready-to-paste message for Surya's Codex conversation. It asks Codex to give the existing Science Terminal app the new look and behavior from the design rulebook, one phase at a time, without breaking anything that already works. Copy everything below the line into Codex.

---

Hi Codex. Science Terminal has a finished design rulebook, and I would like you to restyle and extend the app to match it, in phases.

**Where things are**

- The project now lives at `~/repos/science-terminal`. It is a git repository. Work only there. Do not write into the old folder `~/Documents/Codex/2026-09-23/science-terminal`.
- Read these first, in this order: `AGENTS.md`, `design/DESIGN.md` (especially the section "How to build from this"), `README.md`, `CONTRACT.md`.
- The design files are in `design/`:
  - `design/tokens.css`: every color, size, spacing, corner, shadow, timing and screen width as CSS variables. Dark is the main look.
  - `design/tokens.json`: the same values in the standard design tokens JSON format.
  - `design/scene-look.js`: every value for the 3D look (materials, lights, glow, particles, beam, faint previous beam, labels), plus helper functions that take `THREE` as their first argument. It works with the Three.js 0.186.0 the app already installs.
  - `design/science-terminal-design-system.html`: the visual reference with a working 3D thruster. Open it in a browser and compare side by side. Where the words and this page disagree, the page wins.

**How to work**

- Do the phases below in order. Finish, check and commit each phase before starting the next. Commit after each phase with a plain message saying what the phase did.
- After every phase, `npm test` and `npm run build` must both pass. If a test fails, fix the code, not the test, unless the test checks something the design deliberately changes; in that case say so plainly in the commit message.
- After every phase, check the app in a browser at laptop width (about 1440 by 900) and at phone width (about 375 by 812): no console errors, no sideways scrolling on the phone, and the model visible.
- Keep every existing working feature working: rotate, zoom, selecting the five parts, explode and reassemble, flows, pause, the real Codex question bar (`/api/chat`), the clip gallery and video generation jobs (`/api/clips`), local Kokoro narration, and saving settings and conversation in the browser.
- Keep the app on port 5187. Before phase 1, the server on 5187 may still be running from the old folder: stop that one, run `npm install`, `npm run build` and `npm run dev` from `~/repos/science-terminal`, and confirm the app loads from here. Do not stop or change the separate spacecraft sandbox on port 5186.
- No new frameworks or libraries. The app stays plain JavaScript, Three.js and Vite.
- The state names stay as they are: `powerKw` (0.2 to 5), `exhaustKms` (10 to 60), `efficiency` (0.2 to 0.8), `exploded`, `flow`, `playing`, `selected`, and the part names `tank`, `ppu`, `chamber`, `grids`, `neutralizer`. The reference page uses slightly different names and ranges; map them onto the app's names, and keep the app's ranges.
- Every number shown on screen comes from `src/model.js`. Do not copy numbers from the reference page.
- The old colors in `CONTRACT.md` (graphite `#101719` and so on) are replaced by `design/tokens.css`. Sage `#A6D4BC` stays the interface color.

**Rules that cannot bend** (full list in `design/DESIGN.md`)

1. A color on the model means a physical thing: blue is ions only, amber is neutral gas only, violet is electrical power only, sage is the interface only.
2. The 3D stage is always dark.
3. The model fills the screen; every other control is small, floats over it, and hides after 4 seconds without movement. The voice or question bar always stays.
4. No raw color, size or timing values in interface code. Use the variables in `tokens.css` and the values in `scene-look.js`.
5. Labels and cards on the model are HTML placed over the canvas, never 3D text.

**The phases**

1. **Tokens and the 3D look.** Link `design/tokens.css` and restyle the existing interface with its variables. Switch `src/scene.js` to the materials, lights, glow, particles and background from `design/scene-look.js`. Keep the `createThrusterScene(container, onSelect)` shape and what it returns. Commit.
2. **The stage and floating controls.** Make the model fill the whole window. Turn the path, the question bar, the numbers strip and the view buttons into small floating glass controls over the model that hide after 4 seconds without movement and come back on any movement. The clip gallery and conversation become panels that slide in when asked for. Commit.
3. **Pinned part cards, dragging the beam, and the faint previous beam.** Tapping a part opens a small card joined to it by a leader line that follows the model as it turns. Dragging the beam tip changes exhaust speed. After any change, a faint dashed copy of the old beam and the old numbers stays for 12 seconds, then fades. Commit.
4. **Guided tours.** A tour player with subtitles and camera moves, as on the reference page. Touching the model or pressing "Take over" pauses the tour and hands over control. Commit.
5. **The second panel with a live graph.** The flat explanation panel slides in from the right (from the bottom on narrow screens) with a graph that draws itself, while the 3D view shifts aside so the model stays visible. Commit.
6. **Two views and two part cards on big screens.** When the stage is 1024px wide or more, allow two views at once (for example Forces and Equation) and a second part card through the "Keep open" pin, exactly as described in section 9 of `design/DESIGN.md`. Below 1024px, one of each. Commit.

When each phase is done, reply with: what changed, what you checked and how, and anything you could not check.
