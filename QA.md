# Independent model QA

Status: passed on September 23, 2026. `node --test tests/model.test.mjs` completed with **12 tests passed, 0 failed** using Node.js 25.3.0.

Tested `src/model.js` SHA-256: `c3dfdc621d44001024720ae81251b37d782a0737b5badde1cd3067f3792147b1`.

Scope: the illustrative ideal gridded-ion beam model, documented numeric ranges, and state normalization. No browser automation, live Codex requests, speech generation, or external services are exercised by these tests.

The focused checks cover:

- A numeric reference case with independent SI-unit conversions.
- Momentum conservation, exhaust kinetic power, energy partition, and integrated impulse/mass at nominal and boundary conditions.
- The effects of exhaust speed, input power, and efficiency, including propellant versus firing time for the same impulse.
- Separation of presentation controls from the physical calculation.
- Finite outputs, range clamping, valid part IDs, rejection of unexpected state keys, mutation resistance, and idempotent normalization.

Run with `node --test tests/model.test.mjs` from this project directory.

At the default 1 kW, 30 km/s and 60% efficiency, independently checked outputs are 600 W useful beam power, 400 W losses, 40 mN thrust, 1⅓ mg/s mass flow, and 3⅓ g over 2500 s for 100 N s of total impulse. The conservation check also covers 18 combinations of minimum, nominal and maximum inputs. No model defects were found in this scope.

Passing these checks establishes consistency with the stated educational model. It does not validate a real thruster, variable efficiency, plume divergence, ionization losses beyond the aggregate efficiency term, spacecraft delta-v, lifetime, manufacturing, mission design, or commercial feasibility.

## Generated comparison clip

Status: passed after correction on September 23, 2026. Verified replacement job `1ccab15f-e481-4938-a683-d8b79fd9e53b`, titled “30 vs 60 km/s · 1.0 kW”. Video SHA-256: `ae2a123814d3b4e1f1503ced50cd8fe0d99310e7be4d27b47bffd24842e65634`.

One scientific animation defect was found and corrected by the renderer owner: the initial clip used 12 slow particles and 3 fast particles, with the fast particles travelling twice as fast. Equal-sized particles therefore crossed the scene at half the slow mass rate, contradicting the quarter-flow caption. The corrected renderer uses 16 slow particles and 2 fast particles: one eighth of the spatial density at twice the speed gives one quarter of the mass per second. Decoded frames from the replacement video confirm the 16/2 counts and faster motion. Initial job `45780712-c3c2-4280-add4-3e83a3425a65` is superseded, archived in `data/qa-superseded-clips.json`, and absent from the current gallery job list.

The replacement checks passed:

- Full video and audio decode completed without errors. The file contains H.264 at 1280 × 720 and 24 fps, plus AAC mono at 24 kHz.
- Metadata and PCM narration duration agree at 51.245542 seconds. The 51.208-second video stream ends less than one frame before audio, within the final 0.8-second silent hold.
- All three narration segments have their expected 0.35-second leading and 0.8-second trailing silence. Scene starts follow the measured audio boundaries; the PCM has no clipped samples.
- The stated 1 kW, 30 km/s, 60% case matches the model: 600 W directed beam power, 400 W outside the directed beam, 40 mN thrust, and 1⅓ mg/s. At twice the speed, thrust is 20 mN and mass flow is ⅓ mg/s.
- The 100 N·s comparison correctly uses 3⅓ versus 1⅔ g and 2500 versus 5000 seconds. The impulse bars share one compressed time basis and the slower-exhaust case reaches the target first.
- The inspected poster is readable and unclipped. Narration and captions explicitly distinguish equal total impulse from a complete mission or identical spacecraft change in velocity.

This was read-only artifact and renderer inspection, including decoded frame sampling and audio structure checks. No narration was played, no new job or external AI call was initiated by QA, and no external source was freshly verified. No unresolved scientific inconsistency was found within this fixed-power, equal-efficiency comparison scope.

## Design phase 1 — independent review, September 25, 2026

Independently reran `npm test`: **20 passed, 0 failed**. Reran `npm run build`: passed. Vite reports a non-fatal bundle-size warning for the Three.js/postprocessing bundle (approximately 818 kB minified, 211 kB gzip); these checks do not establish performance on a physical phone.

Reviewed the phase-1 source diff against the handoff. Interface styling imports the design tokens; all CSS variable references in `src/style.css` resolve to definitions in `design/tokens.css`. Scene materials, environment, light setup, bloom, particle colors and beam appearance come from `design/scene-look.js`. The exhaust-speed geometry maps the application's preserved 10–60 km/s range. Reduced-motion preferences stop repeated particle animation and remove orbit damping. Renderer cleanup disposes the added environment, textures and postprocessing resources.

The physical model, server, chat schema, renderer script and existing tests are unchanged in this phase. Existing test coverage therefore still exercises conservation and SI units, state bounds, presentation/physics separation, schema validation, request cancellation, origin protection and clip-job persistence. No tests were weakened or deleted.

This independent gate covers source review, automated tests and production compilation. Laptop/phone visual checks, live Codex requests, video generation, Kokoro playback and saved browser settings require the implementation agent's separate browser evidence; none is claimed by this section.

## Design phase 2 — independent review, September 25, 2026

Reran `npm test`: **20 passed, 0 failed**. Reran `npm run build`: passed, with the same non-fatal Three.js bundle-size warning (approximately 824 kB minified, 213 kB gzip). The deterministic model, service, schema, video renderer and test files remain unchanged.

Source review confirms that the question composer is outside the idle-fading controls, the full-screen stage measures its own width for layout, Escape closes open controls, and conversation text remains available in its drawer. Chat failures appear in both the stage subtitle and a toast even when history is closed. Settings and history retain the existing storage key and normalization. All referenced CSS tokens and literal DOM IDs resolve, with no duplicate literal markup IDs.

The initial review identified three defects, now corrected and independently verified in source: fullscreen rejection shows a toast rather than applying legacy drawer-hiding CSS; the idle canvas cursor is explicitly hidden; and render failure status remains visible while idle and opens the gallery for details. Reran tests and build after these corrections: **20 tests passed**, build passed.

The implementation owner separately reports successful browser checks for the four-second idle fade, focused-question protection, keyboard wake, single lenses, drawer Escape/focus restoration, fullscreen rejection followed by drawer reopening, and phone-width adjustment/gallery controls, with zero console errors. This independent agent did not operate the browser or claim those checks as firsthand observations. The broader smoke-run evidence is recorded by its operator separately.

Phase 1 browser gate (2026-09-25): Chromium at 1440 × 900 and 375 × 812, production build served by this repository on 5187. Both had a visible WebGL model, no horizontal overflow and zero console/page errors. Exercised all five component controls, explode, flows, pause, reset camera, model values, saved-state reload and existing narrated video metadata/playback. Compared the local design-reference stage and inspected screenshots; corrected metal bloom using a separate emissive pass. Screenshot capture produced SwiftShader GPU readback performance warnings only. `npm test` (20/20) and `npm run build` passed again after that correction. The build emits a nonfatal JavaScript bundle-size warning. No hardware-phone, projector or iPad check was performed. PID76472 on 5186 was unchanged; old 5187 PID82231 was replaced by this repo's PID63144 after cwd verification.

Phase 2 browser gate (2026-09-25): production app at 1440 × 900 and 375 × 812, full-window canvas and no document overflow, zero browser console/page errors or warnings with Chromium/ANGLE Metal. Rechecked five parts, numerical controls, saved-state reload, explode, flow and camera reset, plus gallery video playback. Additional browser checks passed idle fade/cursor hiding while retaining question bar, keyboard wake, focused-input protection, every single lens, drawer opening/Escape/focus return, fullscreen-rejection fallback, and phone adjustment/gallery access. The final test/build rerun passed (20 tests). The real Codex action reply and new Kokoro comparison render completed during phase 1 and remain verified through unchanged backend and renderer code; no additional live generation was needed for phase 2. No physical-phone or projector test.

## Timing correction discovered during phase 3 — September 25, 2026

The implementation owner found that production CSS minification converted values such as `4000ms` to `4s`. JavaScript previously used `parseFloat` without preserving the unit, shortening idle and refresh timers and the new ghost hold. The earlier phase-2 statement about the intended four-second delay was therefore not established by that browser check; seeing hidden controls after waiting four seconds did not prove that they had stayed visible beforehand. The historical reports above are retained with this explicit correction.

`src/ui-tokens.js` now converts seconds to milliseconds before JavaScript consumes duration tokens. Added regression tests for equivalent `4000ms`/`4s`, `12000ms`/`12s`, `1500ms`/`1.5s`, refresh timing and subsecond timing, while preserving pixel dimensions and unitless values. Production-browser timing checks must establish both the visible interval before the delay and the transition afterward; their results are recorded by the browser operator separately.

## Design phase 3 — independent review, September 25, 2026

After the readout and timing corrections, `npm test` passes **31 tests**, and `npm run build` passes. The build continues to warn about the nonfatal Three.js bundle size (approximately 834 kB minified, 216 kB gzip). No previous test was removed or weakened.

Six new comparison tests establish that one continuous drag retains its immutable starting state, including across repeated start events and a drag longer than the hold duration; the twelve-second hold begins on release and then fades over 1.5 seconds. Presentation changes and normalized numeric no-ops do not replace or refresh the baseline. New physical changes replace it, and atomic multi-parameter updates retain all the prior inputs together.

Two new model tests check the ideal singly charged xenon quantities used by part cards: about 612.34 V and 1.9597 A at 2 kW input, 60% useful beam efficiency and 30 km/s exhaust. Doubling speed quadruples voltage and quarters current; voltage times current equals directed beam power across boundary and nominal inputs. These are ideal beam calculations, not measured grid-supply or neutralizer performance.

Source review found and verified a correction for a display invalidation defect: selecting a part or toggling a view could overwrite before-values without scheduling their restoration, although the stored comparison itself remained correct. State updates now invalidate the before-value rendering signature. Beam drags, sliders and Codex patches pass through the same normalized state update. Drag cancellation/lost capture/window blur restore orbit controls, and projected card/beam anchors refresh after camera and part transforms each frame. Cards remain one at a time; tours, graph panels and multiple views were not introduced. CSS token and literal DOM-ID checks found no missing definitions or duplicate literal IDs.

This independent gate covers source review, the deterministic checks and production compilation. It does not itself verify rendered leader-line placement, touch targeting, real elapsed browser timing, narration sound quality, phone hardware or external AI connectivity. The implementation owner's browser and live-service evidence is recorded separately.

Phase 3 production-browser gate (2026-09-25):

- Chromium/ANGLE Metal at 1440 × 900 and 375 × 812: visible full-stage WebGL model, zero horizontal page overflow, zero console/page errors or warnings on the final normal-WebGL build. Existing part selection, explode, flow, pause, camera reset, exact controls, local-storage reload and gallery playback passed again.
- Mouse beam drag changed speed through the shared state path and kept the gesture's original 30 km/s snapshot through intermediate moves. Cancelling a drag restored orbit controls. Keyboard slider changes also created a comparison.
- Card anchor coordinates and leader endpoints followed camera orbit and explosion. A separate browser assertion verifies the SVG leader is actually visible (visibility uses the SVG attribute, not an HTML-only property). A camera framing correction keeps the maximum-speed handle clear of the phone's lens rail; default 375px framing puts the handle around x265 rather than behind controls.
- Simulated mobile touch dragged from 30 to the 60 km/s maximum, grabbed that maximum-speed handle again and dragged back to the 10 km/s minimum, then successfully rotated the model. The before-value remained visible after selecting another part. Phone card, comparison label and numbers were visually checked and their layouts adjusted to avoid overlap.
- Production timing measurement after a discrete change: comparison opacity was 1 at 11.001s, 0.731 at 12.403s, and absent at 13.705s. Five gallery GETs over this interval confirm normal 3-second polling. Idle chrome stayed visible at 1s and hid after 4s; keyboard wake/focus protection and drawer Escape/focus behavior passed after the duration-unit correction.
- A real question through the final question bar returned a new Codex answer and supported parameter actions. A real comparison job through the drawer generated and played a new 52.98-second clip. `ffprobe` confirmed H.264 video and AAC audio; the renderer's existing full-decode check also completed. The final service/backend and Kokoro renderer code are unchanged.
- With WebGL deliberately disabled, the explanatory notice appeared and accessible component selection still showed a readable, unanchored card and numerical controls. This intentional negative test naturally logs Three.js's context-creation failure; normal rendering has no console errors.
- Final `npm test`: 31 passed; `npm run build`: passed; `git diff --check`: clean. Nonfatal bundle-size warning remains (~835kB minified / 217kB gzip). No physical phone, Safari, iPad, projector or subjective audio-listening check was performed.

Implementation stopped at phase 3. No tours, graph panel, simultaneous views or spacecraft-wide navigation was added. Final listener check: port 5187 PID63144 cwd is `/Users/suryatejaadluri/repos/science-terminal`; port 5186 remains PID76472.

## Detail and answer placement follow-up — independent review

Added five tests for `src/answer-preview.js`: decimal quantities remain in the first sentence, empty/null answers give no preview, single sentences retain their exact wording and punctuation, paragraph boundaries remain separate, and previews are exact prefixes without changing the full answer. Unpunctuated input stays intact for the browser's fit decision. `npm test`: **36 passed**; `npm run build`: passed with the existing bundle-size warning (approximately 838 kB minified, 217 kB gzip).

Source review confirms that scene-local anchors are translated back into stage coordinates after reserving space for a detail panel. Scene hit-testing remains local to its canvas. Only one detail surface is opened by the revised handlers, and full answers remain in conversation history. Line-count measurement and actual panel/answer/model separation require the browser review; the pure-function tests do not establish those visual results.

Sentence segmentation uses the browser's `Intl.Segmenter`. Decimal quantities and a tested `e.g.` example are preserved, but some abbreviations can be treated as a sentence boundary by that API. A sixth test now covers a conservative fallback for title-only fragments such as `Dr.`; these show the Read answer button. The full original answer remains available; this is not a general guarantee of perfect prose segmentation. This independent agent did not perform browser interaction or subjective audio playback during the follow-up.

Follow-up browser verification (implementation owner, Chromium/ANGLE Metal):

- Tested long saved answers and short single-sentence answers at **1440 × 900**, **982 × 720**, and **375 × 812**. Screenshots and measured rectangles confirm the answer does not intersect the bottom dock or the open part card, Adjust panel, or conversation. The open detail rectangle does not intersect the reserved scene rectangle; the projected grid point remains outside the panel. Closing details restores the full-stage canvas.
- At 982px, the answer now occupies x344–966/y465–546 while Adjust occupies x16–316/y124–451. At 375px, the long-answer button occupies y558–594, Adjust y296–546, and the bottom controls start at y606 (the main dock at y662). The former subtitle/efficiency/Reset collision is gone.
- Verified the complete saved answer remains unchanged and accessible from Read answer. On phone, conversation content scrolls as a single document, with the latest answer opened at its beginning. The exact opening sentence appears only when its measured text fits two lines; no paragraph is line-clamped.
- Keyboard Tab reveals the phone Reset control inside the scrolling Adjust panel and Enter activates it. Separately scrolled Reset into view and activated it by simulated touch. Escape closes details and restores focus.
- Mouse beam dragging with the shifted canvas works on both desktop widths; simulated touch works with a card open on phone. Leader coordinates match the shifted model. Existing narrated gallery video playback and saved settings across reload pass at all three sizes. Zero console/page errors in these runs.
- An independent reviewer inspected all six card/Adjust screenshots and accepted the two collision fixes. Their live browser was unavailable/blocked, so this is **independent visual review**, not independent interactive QA. Browser interaction evidence above is the implementation owner's firsthand run.
- Phone model is smaller while a detail is open. No physical-phone keyboard, Safari, iPad or projector verification; no subjective audio quality check. The preserved Kokoro clip was played, not regenerated for this layout-only correction.

Local evidence: `.qa/layout-check.json`, `.qa/layout-interactions.json`, and `.qa/verified-layout-{1440,982,375}-{card,adjust,conversation}.png` (ignored local QA artifacts).

Final follow-up gate: **37 tests passed**, production build passed, and `git diff --check` was clean. A real Codex question through the final composer returned a complete answer and the Read answer button opened it; zero browser errors. Existing nonfatal Three.js bundle-size warning remains (~838kB minified / 218kB gzip). Port 5187 remains this repository's PID63144; port 5186 remains PID76472.
