# Science Terminal MVP

Local learning workbench with real Codex conversation, interactive gridded-ion thruster, and persistent narrated video gallery. This extends the learning workflow, not company strategy. Port 5187; do not stop or change existing 5186 sandbox. No publishing, API-key configuration, microphone activation, paid integrations or external messages.

Root owns index.html, src/main.js, src/style.css, src/model.js, renderer helper and documentation. Scene agent owns src/scene.js only. Backend agent owns server.mjs, chat.schema.json, tests/server.test.mjs. Independent tester owns tests/model.test.mjs and QA notes only. No concurrent edits to another owner's files.

## Model and view

state = {powerKw:1, exhaustKms:30, efficiency:.6, exploded:false, flow:true, playing:true, selected:'chamber'}.
Numeric ranges powerKw .2–5, exhaustKms 10–60, efficiency .2–.8. Calculate fixed input P, eta: usefulPowerW=1000*powerKw*efficiency, thrustMN=2*usefulPowerW/(1000*exhaustKms)*1000; massFlowMgS=2*usefulPowerW/(1000*exhaustKms)^2*1e6. Illustrative ideal beam model, no mission/manufacturing/cost validation.
part IDs: tank, ppu, chamber, grids, neutralizer. No Hall fields portrayed as gridded-ion acceleration.

src/scene.js exports createThrusterScene(container,onSelect) returning {update(state,metrics,dtSeconds),resetCamera(),resize(),dispose()}. Module imports Three and OrbitControls. Root owns animation loop. Canvas meaningful real 3D with raycast click selection. Show distinct exploded assembly and visible propellant/ion/electrical flows, selectable tank/PPU/chamber/grids/neutralizer. Schematic, not scale or field solver. Accessible component controls live in main.js. Graceful failure if WebGL unavailable. Camera shouldn't spin automatically. Color palette graphite #101719, muted sage #a6d4bc, amber #ecb780, text #eef1e8. Scene background #101719.

## API (same-origin, loopback only)

GET /api/status -> {codex:boolean,kokoro:boolean,detail:string}; reflects observed readiness, not fabricated connection.
POST /api/chat {message:string,history:[{role:'user'|'assistant',content:string}],state:state} -> {answer:string,actions:[{type:'set',key:stateKey,value:number|boolean|string}],followups:string[]}.
Codex schema can use simpler nullable property object internally if better; normalize to above. Never fake AI response. Failure -> non-200 {error:string}. Model gets concise scientific source context, user question and scene; no entire vault. No native Codex task context/history claim. Plain text answer, schema-constrained scene edits, no generated JS execution.
GET /api/clips -> {clips:[{id,title,videoUrl,posterUrl,duration,createdAt,kind}],jobs:[{id,status,title,error?}]}.
POST /api/clips {state:state} -> 202 {id,status:'queued'}; generates a new narrated visual comparison at current parameters using root's scripts/render_clip.py. This endpoint has a clearly bounded lesson template, not arbitrary science video generation. Backend process calls `python3 scripts/render_clip.py --input data/<id>.json --output-dir public/generated/<id>`; root script creates video.mp4, poster.jpg and meta.json {title,duration}. Vite serves public/generated. Backend should run uv with cached Pillow if base python lacks it; coordinate exact command. Job states queued/running/ready/failed persisted in data and survive reload; interrupted prior jobs marked failed on restart. Only one render at a time; reject or queue repeat explicitly.
Base clip id 'propulsion-intro', title 'Faster exhaust. A weaker push?', /media/propulsion.mp4 and /media/propulsion.jpg, duration84.08. Generated clips prepended. Files read allowlisted only; input capped and validated; host/origin protections, no shell interpolation, child timeouts. Server must serve dist when built or Vite middleware in dev.
