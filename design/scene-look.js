/*
  Science Terminal: how the 3D model should look.

  What this is, in plain words: every number that sets the look of the 3D stage (materials, lights,
  glow, particles, the faint previous beam, labels, and how parts react to the pointer), in one plain
  module. These are the exact values used by the working reference screen in
  science-terminal-design-system.html, tuned by eye against the concept image.

  How to use it:
    import { SCENE_LOOK, makeMaterial, applyRendererLook, addLights, makeBloomPass } from './scene-look.js';
  The helpers take the THREE namespace as their first argument, so this file does not import Three.js
  itself and works with whichever version the app installs (tested on 0.169; the app uses 0.186).

  Colors are written as '#RRGGBB' strings. new THREE.Color('#6FB5FF') accepts them directly.
  Rule that never bends: a color on the model means a physical thing. Ions are ion blue, neutral gas is
  gas amber, electrical power is power violet, electrons are electron white. Sage means "you can touch
  this" and is never used for physics, except the thrust arrow, which shows the result of the model.
*/

export const PHYSICS_COLORS = {
  ion: '#6FB5FF',        // ions, the beam, exhaust speed
  ionHot: '#CFE6FF',     // the bright head of each ion dot
  gas: '#E8B27A',        // neutral xenon before it becomes ions
  power: '#B3A2FF',      // electrical power, the power dial arc
  electron: '#E8F0FF',   // electrons from the neutralizer and in the chamber
  sage: '#A6D4BC',       // interface only: handles, selection, the result arrow
};

export const SCENE_LOOK = {
  // Behind the model. Never changes with the page theme.
  background: '#070D0F',
  fog: { color: '#070D0F', near: 16, far: 34 },

  renderer: {
    toneMapping: 'ACESFilmicToneMapping',
    exposure: 0.95,
    maxPixelRatio: 1.75,          // cap for smoothness on high-density screens
    projector4kRenderScale: 0.75, // on a 4K projector, draw at three quarters and let the display scale up
    antialias: true,
  },

  // Metal gets its look from reflections, so every scene needs this soft studio room light.
  environment: { kind: 'RoomEnvironment', blurSigma: 0.04, intensity: 0.32 },

  lights: {
    key:  { type: 'directional', color: '#FFF1E0', intensity: 1.5,  position: [-3, 6, 6] },   // warm white, high, front left
    rim:  { type: 'directional', color: '#7FB6FF', intensity: 2.0,  position: [5, 3, -6] },   // cool blue from behind right: edges separate from the dark
    fill: { type: 'directional', color: '#A6D4BC', intensity: 0.35, position: [2, -2, 5] },   // faint sage from below
    // Glowing light sources. Both get brighter with power.
    plasma: { type: 'point', color: '#7D7DFF', distance: 3.2, decay: 1.6, position: [-0.6, 0, 0],
              intensity: powerKw => 1 + powerKw / 2 },
    beam:   { type: 'point', color: '#6FB5FF', distance: 5, decay: 1.4,
              intensity: beamBrightness => 2.2 * beamBrightness },
  },

  // Glow: only things that give off light glow (plasma, beam, electrons, grab handles). Metal never glows.
  // The high threshold keeps reflections on metal sharp.
  bloom: { strength: 0.8, radius: 0.55, threshold: 0.9 },
  compositing: { maskColor: '#000000' },

  // Base color, metalness, roughness. 'physical' = MeshPhysicalMaterial, 'standard' = MeshStandardMaterial.
  materials: {
    machinedSteel:  { kind: 'physical', color: '#959EA2', metalness: 1.0, roughness: 0.40, clearcoat: 0.2, clearcoatRoughness: 0.45 }, // chamber shell, flanges, bolts
    tankSteel:      { kind: 'physical', color: '#7C8588', metalness: 1.0, roughness: 0.52, clearcoat: 0.1, clearcoatRoughness: 0.45 }, // xenon tank: rougher so its big curve does not flare
    molybdenumGrid: { kind: 'standard', color: '#9EA4A7', metalness: 1.0, roughness: 0.42 }, // screen grid (inner)
    carbonGrid:     { kind: 'standard', color: '#3C4144', metalness: 0.3, roughness: 0.60 }, // accelerator grid (outer)
    darkAnodized:   { kind: 'standard', color: '#28323A', metalness: 0.6, roughness: 0.45 }, // power unit case, mounts, inner lining
    ceramic:        { kind: 'standard', color: '#C9C3B6', metalness: 0.0, roughness: 0.60 }, // insulators, spacers between grids
    copper:         { kind: 'standard', color: '#C98A4B', metalness: 1.0, roughness: 0.35 }, // power cables, connectors
  },

  // The floor and the soft shadow under the model.
  ground: {
    floor: { color: '#05090B', roughness: 1, metalness: 0, envMapIntensity: 0.12 },
    grid: { size: 40, divisions: 80, colorCenter: '#162326', colorLines: '#0F181B', opacity: 0.3 },
    contactShadow: 'painted soft ellipse under the model (a canvas texture), not a real shadow map',
    shadow: { textureSize: 256, center: 'rgba(0,0,0,.75)', edge: 'rgba(0,0,0,0)' },
  },

  // How parts react to the pointer and to choices. Tint is added to the part's glow in sage.
  interaction: {
    hoverTint: 0.14,            // part under the pointer
    selectedTint: 0.06,         // part with an open card (both cards when two are open)
    pulseTint: 0.25,            // brief pulse when a tour or voice answer points at a part
    showOnlyThisOthers: 0.12,   // opacity of the other parts when "Show only this" is on
    fadeRatePerSecond: 8,       // how fast opacity changes settle
    partsViewParticleDim: 0.45, // ions dim to this when the Parts view is on without the Flow view
    partsViewGasDim: 0.5,
    clickTolerancePixels: 6,
  },

  // The beam, its grab handle, and the faint previous beam.
  beam: {
    core: { color: '#6FB5FF', intensity: 1.1, startRadius: 0.56, endRadius: 0.95 },
    halo: { color: '#4A8CFF', intensity: 0.35, startRadius: 0.7, endRadius: 1.3 },
    blending: 'additive',
    brightness: { referenceMassFlowMgS: 2.6666666667, base: 0.45, gain: 0.55, min: 0.35, max: 1.8 },
    shader: { edgePower: 1.6, falloffPower: 0.6, entranceSoftness: 0.03,
      stripeBase: 0.9, stripeStrength: 0.1, stripeFrequency: 36, stripeSpeed: 6,
      glowBase: 1.3, glowGain: 1.1 },
    // Brightness follows the ion flow, so a faster, thinner beam really looks dimmer.
    lengthForSpeed: { minKms: 10, maxKms: 80, minLength: 1.1, extraLength: 4.2 },
    handleRing: { color: '#A6D4BC', glowMultiplier: 1.6, opacityIdle: 0.5, opacityHover: 1.0,
      radius: 0.97, tube: 0.014, grabRadiusPixels: 24, grabRadiusTouchPixels: 30, minimumAxisPixels: 2 },
  },
  previousBeam: {
    color: '#8CC4FF',
    intensity: 0.55,            // about half the live beam
    style: 'dashed outline, same shape as the beam, at the old length',
    ringOpacity: 0.3,
    dashSize: 0.12, gapSize: 0.08, sideCount: 8,
    holdSeconds: 12,            // stays this long after a change ends
    fadeSeconds: 1.5,
    tag: 'before · 30 km/s · 80 mN',
  },

  // Particles are drawn as soft round dots with additive blending (they add light).
  particles: {
    spriteTextureSize: 64,
    spriteCenter: 'rgba(255,255,255,1)',
    spriteEdge: 'rgba(255,255,255,0)',
    worldSizePerPixel: 0.025,
    headGlowMultiplier: 1.7,
    tailGlowMultiplier: 1.5,
    sizeCapPixels: 9,           // times the pixel ratio
    ions:      { color: '#6FB5FF', headColor: '#CFE6FF', size: 3.4, max: 2600,
                 tail: screenSpeed => 0.05 + screenSpeed * 0.045,  // faster ions, longer tail
                 screenSpeed: exhaustKms => 0.9 + exhaustKms / 16 },
    gas:       { color: '#E8B27A', size: 4.2, motion: 'slow drift, no tails' },
    electrons: { color: '#E8F0FF', size: 2.0, count: 80, lifeSeconds: 1.5, motion: 'quick and jittery' },
  },

  // The diffuse discharge glow mixes ion and electron light; it is an illustration, not a plasma solver.
  plasma: { color: '#6FB5FF', intensity: powerKw => 0.25 + powerKw * 0.1,
    edgePower: 2.2, opacity: 0.35, glowMultiplier: 2.2 },

  // The Forces view.
  forces: {
    fieldArrows: { color: '#6FB5FF', glowMultiplier: 1.8 },
    thrustArrow: { color: '#A6D4BC', glowMultiplier: 1.5, length: thrustMn => 0.3 + (thrustMn / 80) * 1.1, maxLength: 2.8 },
    previousThrustArrow: { color: '#A6D4BC', opacity: 0.22 },
  },

  // Labels are HTML placed over the canvas every frame, never 3D text, so they stay sharp at any size.
  labels: {
    background: 'rgba(8,14,16,.55)',
    border: 'rgba(200,230,218,.14)',
    radius: 6,
    font: "500 13px 'Onest', sans-serif",
    number: "500 12px 'IBM Plex Mono', monospace",
    leaderLineWidth: 1,
    leaderColorPlain: '#A5B5B1',   // quiet grey
    leaderColorCard: '#A6D4BC',    // sage when the label belongs to a pinned card
    leaderOpacity: 0.7,
    dotRadiusLabel: 3.5,
    dotRadiusCard: 4.5,
    addedViewLabelOpacity: 0.8,    // labels of the second view are slightly faded and give way
  },

  // Two views and two part cards are allowed only when the stage is at least this wide.
  twoViews: { minStageWidth: 1024, maxViews: 2, maxPartCards: 2 },

  camera: {
    fov: 30,
    damping: 0.09,
    minZoom: 0.6,
    maxZoom: 3.8,
    minPolarAngle: 0.25,
    maxPolarAngle: Math.PI * 0.84,
    fitPadding: 1.12,
    frameInsets: { left: 16, right: 84 }, // Keep the beam handle clear of the floating lens rail.
    moveSecondsMin: 1.2,
    moveSecondsMax: 2.6,
    reducedMotion: 'cut with a 0.2 s fade instead of flying',
    neverRoll: true,
  },
};

/* ---------------- helpers (pass in THREE) ---------------- */

export function makeMaterial(THREE, name, extra = {}) {
  const m = SCENE_LOOK.materials[name];
  if (!m) throw new Error(`No material named ${name}`);
  const { kind, color, ...rest } = m;
  const Ctor = kind === 'physical' ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  return new Ctor({ color: new THREE.Color(color), ...rest, ...extra });
}

export function applyRendererLook(THREE, renderer, scene) {
  const r = SCENE_LOOK.renderer;
  renderer.toneMapping = THREE[r.toneMapping];
  renderer.toneMappingExposure = r.exposure;
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, r.maxPixelRatio));
  scene.background = new THREE.Color(SCENE_LOOK.background);
  scene.fog = new THREE.Fog(SCENE_LOOK.fog.color, SCENE_LOOK.fog.near, SCENE_LOOK.fog.far);
}

// RoomEnvironment comes from 'three/addons/environments/RoomEnvironment.js'.
export function applyEnvironment(THREE, renderer, scene, RoomEnvironment) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, SCENE_LOOK.environment.blurSigma);
  scene.environment = environment.texture;
  scene.environmentIntensity = SCENE_LOOK.environment.intensity;
  room.dispose();
  pmrem.dispose();
  return environment; // Dispose this render target when the owning scene is removed.
}

export function addLights(THREE, scene, { powerKw = 2 } = {}) {
  const L = SCENE_LOOK.lights, out = {};
  for (const name of ['key', 'rim', 'fill']) {
    const d = L[name];
    const light = new THREE.DirectionalLight(d.color, d.intensity);
    light.position.set(...d.position); scene.add(light); out[name] = light;
  }
  out.plasma = new THREE.PointLight(L.plasma.color, L.plasma.intensity(powerKw), L.plasma.distance, L.plasma.decay);
  out.plasma.position.set(...L.plasma.position); scene.add(out.plasma);
  out.beam = new THREE.PointLight(L.beam.color, L.beam.intensity(1), L.beam.distance, L.beam.decay);
  scene.add(out.beam);
  return out;
}

// UnrealBloomPass comes from 'three/addons/postprocessing/UnrealBloomPass.js'.
export function makeBloomPass(THREE, UnrealBloomPass, width, height) {
  const b = SCENE_LOOK.bloom;
  return new UnrealBloomPass(new THREE.Vector2(width, height), b.strength, b.radius, b.threshold);
}
