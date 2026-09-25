# Science Terminal

A local learning workbench: an interactive gridded-ion-thruster model, a real Codex question bar, and a gallery of narrated explanations. Built September 23, 2026 as the first richer interface for the visual-learning protocol.

## Run

From this directory, run `npm run build` and `npm run dev`, then open http://127.0.0.1:5187 . The server binds only to this computer. The existing spacecraft sandbox at port 5186 is separate and unchanged. After source edits, rebuild and reload. Restart the server after backend edits.

Requires the installed Node runtime, signed-in `codex` CLI, Python with Pillow, ffmpeg and local Kokoro at port 8880. No API key is stored here. CLI questions use the existing signed-in ChatGPT account and its usage limits. Rendering uses local Kokoro `af_heart` at 0.96 speed.

## Working features

- Rotate, zoom, select five thruster components, explode/reassemble, show flows and pause motion.
- Change electrical power, exhaust speed and assumed beam efficiency. Derived thrust and mass flow use an explicit ideal beam model.
- Ask a question with the current model attached. Codex can answer and return validated changes to the supported controls. Stop cancels an in-progress question.
- Generate a comparison video from the current numerical settings. A real local job synthesizes narration, renders the animation, verifies full decode and adds the completed clip to the gallery. Existing clips replay in a video pane.
- Model settings and conversation persist in this browser. Clip files and job status persist in this project. Interrupted jobs are marked failed on server restart.

The website conversation is its own short-context Codex CLI exchange. It does not inherit the native Codex task, vault or microphone. Use **Copy scene context** to move the current state back into the native task for voice discussion. Native Codex voice is not embedded here.

The generated-video button currently supports one meaningful lesson template: two exhaust speeds at the same power and efficiency. It does not turn arbitrary chat answers into new scientific animations. New models and lesson templates can be added through the main Codex task. The UI labels this boundary directly.

## Scientific model

`src/model.js` is the deterministic source for the interactive numbers. Electrical input power P and assumed efficiency eta give useful directed beam power eta P. For nonrelativistic exhaust speed v:

- Thrust = 2 eta P / v.
- Mass flow = 2 eta P / v².
- For fixed total impulse I, propellant mass = I/v and firing time = I/thrust.

Power not in the useful beam is not automatically all spacecraft waste heat. Geometry, particle speeds and densities in the 3D model are illustrative. It is not a plasma solver, a flight design, a thermal model or an economic assessment. Video comparison particles use equal packet masses with the proper crossing-rate ratio.

Mechanism sources: [NASA ion-propulsion fact sheet](https://www.nasa.gov/wp-content/uploads/2015/08/ionpropfact_sheet_ps-01628.pdf) and [Dawn ion propulsion](https://science.nasa.gov/mission/dawn/technology/ion-propulsion/).

## Files and checks

Frontend: `src/main.js`, `src/style.css`, `src/scene.js`. Local service: `server.mjs`. Video template: `scripts/render_clip.py`. Completed clips: `public/generated/<id>/`, with script, timing, assumptions and settings in `meta.json`. Registry: `data/jobs.json`. The stock lesson is in `public/media/`.

Run `npm test` for the model and service checks, and `npm run build` for frontend validation. See `QA.md` for the independent evidence. Browser flows and real model/audio generation also require an end-to-end smoke check; unit tests alone do not establish connectivity.

Server uses argument-array process spawning, an ephemeral read-only Codex invocation, disabled shell/browser/plugin tools, structured response validation, bounded requests and local Origin/Host checks. Generated model text never becomes executable JavaScript. Job metadata is separate from public media.

## Later possibilities

The pasted ideas are directions for experiments, not a committed feature backlog: physical failure scenarios, alternative technologies, sourced economic context, mission replay and a map of connected concepts. Prediction and teach-back can be offered when requested. Projector/iPad synchronization, live voice-controlled camera movement and arbitrary lesson generation remain future work.

## Stage interface

The 3D model now fills the window. Floating controls disappear after four seconds of inactivity; moving the pointer, touching the stage or using the keyboard brings them back. The question bar stays visible. Focused controls, open panels and error notices remain available.

Use the right rail for one view at a time: Parts, Flow, Forces, Equation or Economics. The Forces arrow illustrates the calculated thrust direction and magnitude; it is not a force-field solver. The Economics view explains missing evidence without inventing costs. **Adjust** opens the exact parameter sliders. The clock button opens conversation history; **Explanations** opens the existing narrated-video gallery and generation controls. Escape closes an open panel. The topic path describes the current demo rather than a spacecraft-wide navigation hierarchy.

The local design package is the visual source of truth. Phases 1–3 are implemented. Guided tours, live graph panels and simultaneous views remain deferred until real research use.


Tap a part to attach one card to its position; it follows rotation and the exploded assembly. Each card has one job, a calculated live quantity and a **Why?** question. Drag the sage beam ring to change exhaust speed, or use **Adjust** with the keyboard. A physical change keeps the complete starting state of the gesture for 12 seconds after release, then fades over 1.5 seconds. Selection, camera and flow changes do not replace that baseline. The dashed beam and numbers use the same snapshot.

The card's ideal accelerating potential is `mXe × v² / (2e)` and its beam current is `mass flow × e / mXe`, assuming singly charged xenon with mean atomic mass 131.293 u. Their product equals useful beam power. These are ideal beam quantities, not predicted hardware operating voltages, real neutralizer currents or a plasma simulation. Projected cards follow visible camera coordinates; they do not perform full CAD occlusion analysis.

Details now reserve model space instead of covering it: one card or drawer at a time, beside the scene on desktop and below it on a phone. The latest answer sits above the measured controls. A complete opening sentence appears when it fits; **Read full answer** opens the intact conversation. On small screens, long answers use a **Read Codex’s answer** button and the conversation scrolls as one document.
