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

Phase 1 browser gate (2026-09-25): Chromium at 1440 × 900 and 375 × 812, production build served by this repository on 5187. Both had a visible WebGL model, no horizontal overflow and zero console/page errors. Exercised all five component controls, explode, flows, pause, reset camera, model values, saved-state reload and existing narrated video metadata/playback. Compared the local design-reference stage and inspected screenshots; corrected metal bloom using a separate emissive pass. Screenshot capture produced SwiftShader GPU readback performance warnings only. `npm test` (20/20) and `npm run build` passed again after that correction. The build emits a nonfatal JavaScript bundle-size warning. No hardware-phone, projector or iPad check was performed. PID76472 on 5186 was unchanged; old 5187 PID82231 was replaced by this repo's PID63144 after cwd verification.
