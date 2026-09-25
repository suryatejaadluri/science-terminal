import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SCENE_LOOK, PHYSICS_COLORS, makeMaterial, applyRendererLook, applyEnvironment, addLights, makeBloomPass } from '../design/scene-look.js';
import { calculate, RANGES } from './model.js';

// Illustrative, open-section gridded ion thruster, not a field/particle solver.
// Mechanism: NASA Ion Propulsion fact sheet PS-01628, pp. 1–2:
// https://www.nasa.gov/wp-content/uploads/2015/08/ionpropfact_sheet_ps-01628.pdf
// Deliberately omit detailed magnetic confinement, regulation and thermal hardware.
export function createThrusterScene(container, onSelect = () => {}) {
  const notice = document.createElement('div');
  notice.setAttribute('role', 'status');
  notice.className = 'scene-notice';
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: SCENE_LOOK.renderer.antialias, alpha: false });
  } catch {
    notice.textContent = 'The 3D assembly needs WebGL. Component descriptions and the lesson controls remain available.';
    container.append(notice);
    return { update() {}, resetCamera() {}, resize() {}, getAnchors() { return { parts: {}, beamStart: { x: 0, y: 0, visible: false }, beamTip: { x: 0, y: 0, visible: false } }; }, dispose() { notice.remove(); } };
  }

  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  canvas.setAttribute('aria-label', 'Gridded ion thruster assembly. Drag to orbit, pinch or scroll to zoom, click a component to inspect it, and drag the beam tip to change exhaust speed. Equivalent controls are available in Parts and Adjust.');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.append(canvas);
  const scene = new THREE.Scene();
  applyRendererLook(THREE, renderer, scene);
  const environment = applyEnvironment(THREE, renderer, scene, RoomEnvironment);
  const lights = addLights(THREE, scene, { powerKw: 1 });
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionPreference.matches;
  const camera = new THREE.OrthographicCamera(-5, 5, 3.4, -3.4, 0.05, 70);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reducedMotion;
  controls.dampingFactor = SCENE_LOOK.camera.damping;
  controls.enablePan = false;
  controls.minZoom = SCENE_LOOK.camera.minZoom;
  controls.maxZoom = SCENE_LOOK.camera.maxZoom;
  controls.minPolarAngle = SCENE_LOOK.camera.minPolarAngle;
  controls.maxPolarAngle = SCENE_LOOK.camera.maxPolarAngle;
  controls.autoRotate = false;
  const motionChanged = event => { reducedMotion = event.matches; controls.enableDamping = !reducedMotion; };
  motionPreference.addEventListener('change', motionChanged);
  // Render bloom separately so metal reflections never acquire an emissive halo.
  const bloomComposer = new EffectComposer(renderer);
  bloomComposer.renderToScreen = false;
  const bloom = makeBloomPass(THREE, UnrealBloomPass, container.clientWidth || 1, container.clientHeight || 1);
  bloomComposer.addPass(new RenderPass(scene, camera));
  bloomComposer.addPass(bloom);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const composite = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { baseTexture: { value: null }, bloomTexture: { value: bloomComposer.renderTarget2.texture } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D baseTexture; uniform sampler2D bloomTexture; varying vec2 vUv;
      void main(){ gl_FragColor=texture2D(baseTexture,vUv)+vec4(texture2D(bloomTexture,vUv).rgb,0.0); }`,
  }), 'baseTexture');
  composer.addPass(composite);
  composer.addPass(new OutputPass());
  const bloomMask = new THREE.MeshBasicMaterial({ color: SCENE_LOOK.compositing.maskColor, side: THREE.DoubleSide, fog: false });
  const maskColor = new THREE.Color(SCENE_LOOK.compositing.maskColor);
  const maskedMaterials = new Map();
  const emitters = [];
  function renderScene() {
    const background = scene.background, fog = scene.fog;
    scene.background = maskColor; scene.fog = null;
    scene.traverse(object => {
      if ((object.isMesh || object.isSprite || object.isLine) && !object.userData.emitsLight) {
        maskedMaterials.set(object, object.material); object.material = bloomMask;
      }
    });
    bloomComposer.render();
    maskedMaterials.forEach((mat, object) => { object.material = mat; });
    maskedMaterials.clear();
    scene.background = background; scene.fog = fog;
    // The bloom image already contains the original emitter. Hide it in the base pass to avoid doubling it to white.
    scene.traverse(object => {
      if (object.userData.emitsLight && object.visible) { emitters.push(object); object.visible = false; }
    });
    composer.render();
    emitters.forEach(object => { object.visible = true; });
    emitters.length = 0;
  }

  const assembly = new THREE.Group(); scene.add(assembly);
  const parts = new Map();
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const shaded = [];
  let disposed = false;
  let contextLost = false;
  let time = 0;
  let explosion = 0;
  let exploded = false;
  let selected = 'chamber';
  let hovered = null;
  let lastConnections = -1;
  let currentExhaustKms = 30;
  let beamHovered = false;
  let anchors = { parts: {} };
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

  function material(name, extra = {}) {
    const mat = makeMaterial(THREE, name, extra);
    materials.add(mat); return mat;
  }
  function basic(color, extra = {}) {
    const mat = new THREE.MeshBasicMaterial({ ...(color === undefined ? {} : { color }), toneMapped: false, ...extra });
    materials.add(mat); return mat;
  }
  function part(id, position, offset) {
    const group = new THREE.Group();
    group.userData.part = id;
    group.userData.rest = v3(...position);
    group.userData.offset = v3(...offset);
    group.position.copy(group.userData.rest);
    assembly.add(group); parts.set(id, group); return group;
  }
  function mesh(group, geometry, mat, position = [0, 0, 0]) {
    geometries.add(geometry);
    const item = new THREE.Mesh(geometry, mat);
    item.position.set(...position);
    group.add(item); return item;
  }
  function partMaterial(id, name, extra = {}) {
    const mat = material(name, { emissive: PHYSICS_COLORS.sage, emissiveIntensity: 0, ...extra });
    shaded.push({ id, mat }); return mat;
  }
  const box = (g, size, mat, p) => mesh(g, new THREE.BoxGeometry(...size), mat, p);
  function cylinder(g, radius, length, mat, p = [0, 0, 0], top = radius) {
    const item = mesh(g, new THREE.CylinderGeometry(top, radius, length, 40), mat, p);
    item.rotation.z = -Math.PI / 2; return item;
  }
  function ring(g, radius, tube, mat, p = [0, 0, 0]) {
    const item = mesh(g, new THREE.TorusGeometry(radius, tube, 10, 56), mat, p);
    item.rotation.y = Math.PI / 2; return item;
  }
  const dark = material('darkAnodized');
  const ceramic = material('ceramic');
  const fastener = material('machinedSteel');
  // Shared soft sprite texture keeps dots round and glow confined to the flowing particles.
  const spriteCanvas = document.createElement('canvas');
  const spriteSize = SCENE_LOOK.particles.spriteTextureSize;
  spriteCanvas.width = spriteCanvas.height = spriteSize;
  const spriteContext = spriteCanvas.getContext('2d');
  const gradient = spriteContext.createRadialGradient(spriteSize / 2, spriteSize / 2, 0, spriteSize / 2, spriteSize / 2, spriteSize / 2);
  gradient.addColorStop(0, SCENE_LOOK.particles.spriteCenter);
  gradient.addColorStop(1, SCENE_LOOK.particles.spriteEdge);
  spriteContext.fillStyle = gradient; spriteContext.fillRect(0, 0, spriteSize, spriteSize);
  const spriteTexture = new THREE.CanvasTexture(spriteCanvas); textures.add(spriteTexture);
  function particleMaterial(color, intensity = 1) {
    const mat = new THREE.SpriteMaterial({ map: spriteTexture, color: new THREE.Color(color).multiplyScalar(intensity),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    materials.add(mat); return mat;
  }
  const gasMaterial = particleMaterial(PHYSICS_COLORS.gas);
  const ionMaterial = particleMaterial(PHYSICS_COLORS.ionHot, SCENE_LOOK.particles.headGlowMultiplier);
  const electronMaterial = particleMaterial(PHYSICS_COLORS.electron, SCENE_LOOK.particles.headGlowMultiplier);
  const powerMaterial = particleMaterial(PHYSICS_COLORS.power, SCENE_LOOK.particles.headGlowMultiplier);

  const tank = part('tank', [-2.5, 0.25, -0.12], [-0.85, 0.3, -0.06]);
  const tankMetal = partMaterial('tank', 'tankSteel');
  cylinder(tank, 0.47, 0.76, tankMetal);
  for (const x of [-0.38, 0.38]) {
    const cap = mesh(tank, new THREE.SphereGeometry(0.47, 32, 20), tankMetal, [x, 0, 0]);
    cap.scale.x = 0.62;
  }
  for (const x of [-0.23, 0.23]) ring(tank, 0.478, 0.025, dark, [x, 0, 0]);
  cylinder(tank, 0.13, 0.23, ceramic, [0.72, 0, 0]);
  cylinder(tank, 0.073, 0.16, fastener, [0.89, 0, 0]);
  box(tank, [0.13, 0.16, 0.2], fastener, [0.81, -0.08, 0]);

  const ppu = part('ppu', [-1.9, -1.13, 0.22], [-0.45, -0.53, 0.35]);
  const ppuMetal = partMaterial('ppu', 'darkAnodized');
  box(ppu, [1.14, 0.55, 0.78], ppuMetal, [0, 0, 0]);
  box(ppu, [1.18, 0.05, 0.82], dark, [0, -0.3, 0]);
  for (let i = 0; i < 8; i++) box(ppu, [0.045, 0.16, 0.73], ppuMetal, [-0.48 + i * 0.137, 0.34, 0]);
  for (const z of [-0.23, 0, 0.23]) cylinder(ppu, 0.055, 0.12, ceramic, [0.61, 0, z]);
  for (const x of [-0.46, 0.46]) for (const z of [-0.29, 0.29]) {
    const bolt = cylinder(ppu, 0.03, 0.035, fastener, [x, 0.297, z]);
    bolt.rotation.z = 0;
  }

  const chamber = part('chamber', [0, 0.13, 0], [-0.16, 0, 0]);
  const chamberMetal = partMaterial('chamber', 'machinedSteel', { side: THREE.DoubleSide });
  // A deliberate open section reveals the discharge cavity, rather than a solid can.
  const shell = mesh(chamber, new THREE.CylinderGeometry(0.7, 0.7, 1.66, 56, 1, true, 0, Math.PI * 2 - 1.95), chamberMetal);
  shell.rotation.z = -Math.PI / 2;
  const liner = mesh(chamber, new THREE.CylinderGeometry(0.65, 0.65, 1.59, 56, 1, true, 0, Math.PI * 2 - 1.95), dark);
  liner.rotation.z = -Math.PI / 2;
  cylinder(chamber, 0.67, 0.055, chamberMetal, [-0.81, 0, 0]);
  for (const x of [-0.8, 0.8]) ring(chamber, 0.7, 0.043, chamberMetal, [x, 0, 0]);
  cylinder(chamber, 0.14, 0.32, ceramic, [-0.58, 0, 0]);
  cylinder(chamber, 0.084, 0.13, fastener, [-0.35, 0, 0]);
  for (const x of [-0.53, 0.5]) {
    const collar = mesh(chamber, new THREE.CylinderGeometry(0.717, 0.717, 0.055, 48, 1, true, 0, Math.PI * 2 - 1.95), fastener, [x, 0, 0]);
    collar.rotation.z = -Math.PI / 2;
  }
  for (const z of [-0.46, 0.46]) box(chamber, [0.19, 0.19, 0.14], dark, [-0.57, -0.68, z]);

  const grids = part('grids', [0.91, 0.13, 0], [1.06, 0, 0]);
  const screenMetal = partMaterial('grids', 'molybdenumGrid');
  const accelMetal = partMaterial('grids', 'carbonGrid');
  function perforatedGrid(mat, x) {
    const plate = new THREE.Shape();
    plate.absarc(0, 0, 0.69, 0, Math.PI * 2, false);
    for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) {
      if (Math.hypot(y * 0.18, z * 0.18) > 0.56) continue;
      const hole = new THREE.Path();
      hole.absarc(y * 0.18, z * 0.18, 0.061, 0, Math.PI * 2, true);
      plate.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(plate, { depth: 0.025, bevelEnabled: false, curveSegments: 12 });
    geo.rotateY(Math.PI / 2);
    return mesh(grids, geo, mat, [x, 0, 0]);
  }
  const screen = perforatedGrid(screenMetal, 0);
  const accelerator = perforatedGrid(accelMetal, 0.18);
  const screenRing = ring(grids, 0.705, 0.045, screenMetal);
  const acceleratorRing = ring(grids, 0.705, 0.045, accelMetal, [0.18, 0, 0]);
  const gridSpacers = [Math.PI / 3, Math.PI, Math.PI * 5 / 3].map(angle =>
    cylinder(grids, 0.026, 0.2, ceramic, [0.09, 0.76 * Math.sin(angle), 0.76 * Math.cos(angle)]));

  const neutralizer = part('neutralizer', [1.17, 1.05, 0.05], [0.65, 0.55, 0.2]);
  const neutralizerMetal = partMaterial('neutralizer', 'machinedSteel');
  cylinder(neutralizer, 0.13, 0.54, neutralizerMetal);
  cylinder(neutralizer, 0.16, 0.15, ceramic, [-0.26, 0, 0]);
  cylinder(neutralizer, 0.073, 0.16, dark, [0.34, 0, 0]);
  ring(neutralizer, 0.076, 0.018, accelMetal, [0.43, 0, 0]);
  box(neutralizer, [0.26, 0.25, 0.12], dark, [-0.14, -0.23, 0]);

  // A ground plane and painted contact shadow anchor the schematic without pretending to be a test chamber.
  const floorMaterial = new THREE.MeshStandardMaterial(SCENE_LOOK.ground.floor); materials.add(floorMaterial);
  const floor = mesh(scene, new THREE.PlaneGeometry(60, 60), floorMaterial, [0, -2.28, -0.5]);
  floor.rotation.x = -Math.PI / 2;
  const floorLook = SCENE_LOOK.ground.grid;
  const grid = new THREE.GridHelper(floorLook.size, floorLook.divisions, floorLook.colorCenter, floorLook.colorLines);
  grid.position.set(0, -2.27, -0.5);
  grid.material.transparent = true; grid.material.opacity = floorLook.opacity;
  materials.add(grid.material); geometries.add(grid.geometry); scene.add(grid);
  const shadowCanvas = document.createElement('canvas');
  const shadowLook = SCENE_LOOK.ground.shadow;
  shadowCanvas.width = shadowCanvas.height = shadowLook.textureSize;
  const shadowContext = shadowCanvas.getContext('2d'), halfShadow = shadowLook.textureSize / 2;
  const shadowGradient = shadowContext.createRadialGradient(halfShadow, halfShadow, 0, halfShadow, halfShadow, halfShadow);
  shadowGradient.addColorStop(0, shadowLook.center); shadowGradient.addColorStop(1, shadowLook.edge);
  shadowContext.fillStyle = shadowGradient; shadowContext.fillRect(0, 0, shadowLook.textureSize, shadowLook.textureSize);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas); textures.add(shadowTexture);
  const shadow = mesh(scene, new THREE.PlaneGeometry(7.2, 3.4), basic(undefined, { map: shadowTexture, transparent: true, depthWrite: false }), [-0.8, -2.26, 0]);
  shadow.rotation.x = -Math.PI / 2;

  const links = new THREE.Group(); assembly.add(links);
  const tubeMaterial = material('copper');
  const wireMaterial = material('darkAnodized');
  const linkMeshes = [];
  const powerCurves = [];
  let gasCurve;
  let neutralizerCurve;
  function link(index, points, radius, mat, owner) {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 28, radius, 6, false);
    if (linkMeshes[index]) {
      geometries.delete(linkMeshes[index].geometry);
      linkMeshes[index].geometry.dispose();
      linkMeshes[index].geometry = geo;
    } else {
      linkMeshes[index] = mesh(links, geo, mat);
      linkMeshes[index].userData.part = owner;
    }
    geometries.add(geo); return curve;
  }
  function endpoint(group, x = 0, y = 0, z = 0) {
    return group.position.clone().add(v3(x, y, z));
  }
  function updateConnections() {
    const gasA = endpoint(tank, 0.97), gasB = endpoint(chamber, -0.86);
    gasCurve = link(0, [gasA, gasA.clone().add(v3(0.2, 0, 0)), gasB.clone().add(v3(-0.18, 0, 0)), gasB], 0.034, tubeMaterial, 'tank');
    const a = endpoint(ppu, 0.67, 0, -0.22);
    const endPoints = [endpoint(chamber, -0.5, -0.55, -0.3), endpoint(grids, 0.05, -0.69, -0.1), endpoint(neutralizer, -0.37)];
    endPoints.forEach((b, i) => {
      powerCurves[i] = link(i + 1, [a.clone().add(v3(0, 0, i * 0.15)), a.clone().add(v3(0.45, -0.05, -0.25 - i * 0.08)), v3(b.x - 0.2, b.y - 0.3, b.z - 0.16), b], 0.021, wireMaterial, 'ppu');
    });
    const n = endpoint(neutralizer, 0.46);
    neutralizerCurve = new THREE.CubicBezierCurve3(n, n.clone().add(v3(0.45, 0, 0)), endpoint(grids, 1.05, 0.3, 0), endpoint(grids, 1.8, 0.08, 0));
  }

  const flows = new THREE.Group(); assembly.add(flows);
  function dot(mat, size) {
    const item = new THREE.Sprite(mat);
    item.scale.setScalar(size * SCENE_LOOK.particles.worldSizePerPixel);
    item.userData.emitsLight = true;
    flows.add(item); return item;
  }
  const gasDots = Array.from({ length: 7 }, () => dot(gasMaterial, SCENE_LOOK.particles.gas.size));
  const chamberNeutrals = Array.from({ length: 12 }, () => dot(gasMaterial, SCENE_LOOK.particles.gas.size));
  const ions = Array.from({ length: 45 }, (_, i) => {
    const item = dot(ionMaterial, SCENE_LOOK.particles.ions.size);
    item.userData.lane = i % 9; item.userData.slot = Math.floor(i / 9); return item;
  });
  const electrons = Array.from({ length: 8 }, () => dot(electronMaterial, SCENE_LOOK.particles.electrons.size));
  const powerDots = Array.from({ length: 6 }, () => dot(powerMaterial, SCENE_LOOK.particles.electrons.size));
  const internalElectrons = Array.from({ length: 16 }, () => dot(electronMaterial, SCENE_LOOK.particles.electrons.size));
  const tailGeometry = new THREE.BufferGeometry();
  tailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ions.length * 6), 3).setUsage(THREE.DynamicDrawUsage));
  tailGeometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ions.length * 6), 3).setUsage(THREE.DynamicDrawUsage));
  const tailMaterial = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  materials.add(tailMaterial); geometries.add(tailGeometry);
  const tails = new THREE.LineSegments(tailGeometry, tailMaterial); tails.frustumCulled = false; tails.userData.emitsLight = true; flows.add(tails);
  const tailColor = new THREE.Color(PHYSICS_COLORS.ion).multiplyScalar(SCENE_LOOK.particles.tailGlowMultiplier);

  // This luminous envelope is a schematic of the beam, not a computed plasma density or field.
  const beam = new THREE.Group(); flows.add(beam);
  const shader = SCENE_LOOK.beam.shader;
  function beamMaterial(look) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(look.color) }, uI: { value: look.intensity }, uTime: { value: 0 }, uFlow: { value: 1 } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uI; uniform float uTime; uniform float uFlow;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ float c=abs(dot(normalize(vN),normalize(vV))); float y=vUv.y;
          float core=pow(c,${shader.edgePower.toFixed(2)});
          float fall=pow(1.0-y,${shader.falloffPower.toFixed(2)})*smoothstep(0.0,${shader.entranceSoftness.toFixed(2)},y);
          float stripe=${shader.stripeBase.toFixed(2)}+${shader.stripeStrength.toFixed(2)}*sin(y*${shader.stripeFrequency.toFixed(2)}-uTime*uFlow*${shader.stripeSpeed.toFixed(2)});
          float a=core*fall*stripe*uI; gl_FragColor=vec4(uColor*a*(${shader.glowBase.toFixed(2)}+${shader.glowGain.toFixed(2)}*core),a); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    materials.add(mat); return mat;
  }
  function beamGeometry(look) {
    const geo = new THREE.CylinderGeometry(look.endRadius, look.startRadius, 1, 56, 1, true);
    geo.translate(0, 0.5, 0); geo.rotateZ(-Math.PI / 2); return geo;
  }
  const beamCoreMaterial = beamMaterial(SCENE_LOOK.beam.core);
  const beamHaloMaterial = beamMaterial(SCENE_LOOK.beam.halo);
  const beamCore = mesh(beam, beamGeometry(SCENE_LOOK.beam.core), beamCoreMaterial);
  const beamHalo = mesh(beam, beamGeometry(SCENE_LOOK.beam.halo), beamHaloMaterial);
  beamCore.userData.emitsLight = beamHalo.userData.emitsLight = true;
  const plasmaLook = SCENE_LOOK.plasma;
  const plasmaMaterial = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(plasmaLook.color) }, uI: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uI; varying vec3 vN; varying vec3 vV;
      void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),${plasmaLook.edgePower.toFixed(2)});
        float a=f*uI*${plasmaLook.opacity.toFixed(2)}; gl_FragColor=vec4(uColor*a*${plasmaLook.glowMultiplier.toFixed(2)},a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  materials.add(plasmaMaterial);
  const plasma = mesh(chamber, new THREE.SphereGeometry(0.57, 32, 24), plasmaMaterial);
  plasma.scale.x = 1.2; plasma.userData.emitsLight = true;

  // A sage ring is an interface handle, distinct from ion-blue physics.
  const handleLook = SCENE_LOOK.beam.handleRing;
  const handleMaterial = basic(new THREE.Color(handleLook.color).multiplyScalar(handleLook.glowMultiplier), {
    transparent: true, opacity: handleLook.opacityIdle, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const beamHandle = ring(assembly, handleLook.radius, handleLook.tube, handleMaterial);
  beamHandle.userData.emitsLight = true;
  // Dashed lines preserve the old envelope without covering the live beam.
  const previousBeam = new THREE.Group(); assembly.add(previousBeam); previousBeam.visible = false;
  const previousLook = SCENE_LOOK.previousBeam;
  const previousMaterial = new THREE.LineDashedMaterial({ color: previousLook.color, transparent: true,
    opacity: previousLook.intensity, dashSize: previousLook.dashSize, gapSize: previousLook.gapSize,
    depthWrite: false, toneMapped: false });
  materials.add(previousMaterial);
  function previousLine(points, closed = false) {
    const geo = new THREE.BufferGeometry().setFromPoints(points); geometries.add(geo);
    const line = closed ? new THREE.LineLoop(geo, previousMaterial) : new THREE.Line(geo, previousMaterial);
    line.computeLineDistances(); line.userData.emitsLight = true; previousBeam.add(line); return line;
  }
  for (let i = 0; i < previousLook.sideCount; i++) {
    const a = i / previousLook.sideCount * Math.PI * 2;
    previousLine([v3(0, Math.sin(a) * SCENE_LOOK.beam.core.startRadius, Math.cos(a) * SCENE_LOOK.beam.core.startRadius),
      v3(1, Math.sin(a) * SCENE_LOOK.beam.core.endRadius, Math.cos(a) * SCENE_LOOK.beam.core.endRadius)]);
  }
  for (const [x, radius] of [[0, SCENE_LOOK.beam.core.startRadius], [1, SCENE_LOOK.beam.core.endRadius]]) {
    previousLine(Array.from({ length: 65 }, (_, i) => {
      const a = i / 64 * Math.PI * 2; return v3(x, Math.sin(a) * radius, Math.cos(a) * radius);
    }), true);
  }

  // The single Forces lens shows the spacecraft's reaction opposite the outgoing ion beam.
  const forces = new THREE.Group(); assembly.add(forces);
  const thrustLook = SCENE_LOOK.forces.thrustArrow;
  const thrustMaterial = basic(new THREE.Color(thrustLook.color).multiplyScalar(thrustLook.glowMultiplier));
  const thrustShaft = cylinder(forces, 0.028, 1, thrustMaterial);
  const thrustHead = mesh(forces, new THREE.ConeGeometry(0.105, 0.25, 20), thrustMaterial);
  thrustHead.rotation.z = Math.PI / 2;
  thrustShaft.userData.emitsLight = thrustHead.userData.emitsLight = true;
  forces.position.set(0.1, 0.95, 0.65);
  forces.visible = false;

  function beamLength(exhaust) {
    const look = SCENE_LOOK.beam.lengthForSpeed;
    return look.minLength + (exhaust - RANGES.exhaustKms[0]) / (RANGES.exhaustKms[1] - RANGES.exhaustKms[0]) * look.extraLength;
  }

  function fitCamera(reset = false) {
    const width = Math.max(1, container.clientWidth || 650);
    const height = Math.max(1, container.clientHeight || 430);
    const expansion = Number(exploded);
    const furthestGridExit = grids.userData.rest.x + grids.userData.offset.x * expansion + 0.18 + 0.24 * expansion + 0.035;
    const maxBeamX = furthestGridExit + beamLength(RANGES.exhaustKms[1]) + handleLook.tube;
    const envelopeRadius = Math.max(SCENE_LOOK.beam.halo.endRadius, handleLook.radius);
    const min = exploded ? v3(-4.15, -2.12, -envelopeRadius) : v3(-3.3, -1.53, -envelopeRadius);
    const max = exploded ? v3(maxBeamX, 1.9, envelopeRadius) : v3(maxBeamX, 1.48, envelopeRadius);
    const center = v3((min.x + max.x) / 2, (min.y + max.y) / 2, 0);
    const direction = reset ? v3(3.1, 2.8, 8.5).normalize() : camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(direction, 16);
    camera.lookAt(center); camera.updateMatrixWorld();
    let x = 0, y = 0;
    for (const xx of [min.x, max.x]) for (const yy of [min.y, max.y]) for (const zz of [min.z, max.z]) {
      const projected = v3(xx, yy, zz).applyMatrix4(camera.matrixWorldInverse);
      x = Math.max(x, Math.abs(projected.x)); y = Math.max(y, Math.abs(projected.y));
    }
    const aspect = width / height;
    const insets = SCENE_LOOK.camera.frameInsets;
    const usableWidth = Math.max(1, width - insets.left - insets.right);
    const halfY = Math.max(y, x / (usableWidth / height)) * SCENE_LOOK.camera.fitPadding;
    camera.left = -halfY * aspect; camera.right = halfY * aspect;
    camera.top = halfY; camera.bottom = -halfY;
    if (reset) camera.zoom = 1;
    // A view offset reserves CSS-pixel space for controls even when OrbitControls changes zoom.
    camera.setViewOffset(width, height, (insets.right - insets.left) / 2, 0, width, height);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloomComposer.setSize(width, height);
    controls.update();
  }
  function resize() { if (!disposed) fitCamera(false); }
  function resetCamera() { if (!disposed) fitCamera(true); }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDown = null;
  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    for (const result of raycaster.intersectObjects([...parts.values(), links], true)) {
      let object = result.object;
      while (object && !object.userData.part) object = object.parent;
      if (object?.userData.part) return object.userData.part;
    }
    return null;
  }
  function project(point) {
    const p = point.clone().project(camera);
    const rect = canvas.getBoundingClientRect(), containerRect = container.getBoundingClientRect();
    return { x: (p.x + 1) * rect.width / 2 + rect.left - containerRect.left,
      y: (1 - p.y) * rect.height / 2 + rect.top - containerRect.top,
      visible: p.z >= -1 && p.z <= 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 };
  }
  function refreshAnchors() {
    scene.updateMatrixWorld(true); camera.updateMatrixWorld();
    const localAnchors = { tank: [0, 0.25, 0.25], ppu: [0, 0.35, 0.2], chamber: [0, 0.55, 0.3], grids: [0.1, 0.6, 0.15], neutralizer: [0.3, 0.08, 0.1] };
    anchors = { parts: Object.fromEntries([...parts].map(([id, group]) => [id, project(group.localToWorld(v3(...localAnchors[id])))])),
      beamStart: project(beam.getWorldPosition(v3())), beamTip: project(beamHandle.getWorldPosition(v3())) };
    if (previousBeam.visible) anchors.previousBeamTip = project(previousBeam.localToWorld(v3(1, 0, 0)));
  }
  function getAnchors() { return anchors; }
  function isBeamHit(event) {
    if (!anchors.beamTip?.visible) return false;
    const rect = container.getBoundingClientRect();
    const center = anchors.beamTip;
    const ringCenter = beamHandle.getWorldPosition(v3());
    const ringY = project(ringCenter.clone().add(v3(0, handleLook.radius, 0)));
    const ringZ = project(ringCenter.clone().add(v3(0, 0, handleLook.radius)));
    const minRadius = event.pointerType === 'touch' ? handleLook.grabRadiusTouchPixels : handleLook.grabRadiusPixels;
    const radius = Math.max(minRadius, Math.hypot(ringY.x - center.x, ringY.y - center.y), Math.hypot(ringZ.x - center.x, ringZ.y - center.y));
    return Math.hypot(event.clientX - rect.left - center.x, event.clientY - rect.top - center.y) <= radius;
  }
  let dragging = null;
  function dispatchDrag(phase, exhaustKms = currentExhaustKms) {
    container.dispatchEvent(new CustomEvent('beam-drag', { detail: { phase, exhaustKms } }));
  }
  function stopDrag(phase, event) {
    if (!dragging || (event && event.pointerId !== dragging.id)) return false;
    const id = dragging.id, previousControls = dragging.controlsEnabled, previousDamping = dragging.damping;
    dragging = null; pointerDown = null;
    controls.enabled = previousControls; controls.enableDamping = previousDamping && !reducedMotion;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    canvas.style.cursor = beamHovered ? 'ew-resize' : 'grab';
    dispatchDrag(phase);
    return true;
  }
  const down = event => {
    if (disposed || contextLost || event.button !== 0) return;
    if (dragging) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    if (!isBeamHit(event)) { pointerDown = { x: event.clientX, y: event.clientY, id: event.pointerId }; return; }
    event.preventDefault(); event.stopImmediatePropagation();
    // Finish any residual orbit damping before fixing the gesture's screen axis.
    const damping = controls.enableDamping, controlsEnabled = controls.enabled;
    controls.enableDamping = false; controls.update(); controls.enabled = false;
    refreshAnchors();
    const start = beam.getWorldPosition(v3()), screenStart = project(start), screenUnit = project(start.clone().add(v3(1, 0, 0)));
    let axisX = screenUnit.x - screenStart.x, axisY = screenUnit.y - screenStart.y;
    if (Math.hypot(axisX, axisY) < handleLook.minimumAxisPixels) {
      // Looking exactly into the beam collapses its projection; horizontal motion remains useful.
      axisX = canvas.clientWidth * camera.zoom / (camera.right - camera.left); axisY = 0;
    }
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, exhaustKms: currentExhaustKms,
      axisX, axisY, damping, controlsEnabled };
    pointerDown = null; beamHovered = true;
    canvas.setPointerCapture(event.pointerId); canvas.style.cursor = 'ew-resize';
    dispatchDrag('start');
  };
  const up = event => {
    if (dragging) {
      event.preventDefault(); event.stopImmediatePropagation(); stopDrag('end', event); return;
    }
    if (pointerDown?.id === event.pointerId && Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) < SCENE_LOOK.interaction.clickTolerancePixels) {
      const id = hit(event); if (id) onSelect(id);
    }
    pointerDown = null;
  };
  const move = event => {
    if (dragging) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (event.pointerId !== dragging.id) return;
      const dx = event.clientX - dragging.x, dy = event.clientY - dragging.y;
      const lengthDelta = (dx * dragging.axisX + dy * dragging.axisY) / (dragging.axisX ** 2 + dragging.axisY ** 2);
      const speedDelta = lengthDelta / SCENE_LOOK.beam.lengthForSpeed.extraLength * (RANGES.exhaustKms[1] - RANGES.exhaustKms[0]);
      currentExhaustKms = THREE.MathUtils.clamp(dragging.exhaustKms + speedDelta, ...RANGES.exhaustKms);
      dispatchDrag('change'); return;
    }
    beamHovered = isBeamHit(event); hovered = beamHovered ? null : hit(event);
    canvas.style.cursor = beamHovered ? 'ew-resize' : hovered ? 'pointer' : 'grab';
  };
  const leave = () => { if (!dragging) { hovered = null; pointerDown = null; beamHovered = false; canvas.style.cursor = 'grab'; } };
  const cancel = event => { if (stopDrag('cancel', event)) { event.preventDefault(); event.stopImmediatePropagation(); } else leave(); };
  const captureLost = event => { stopDrag('cancel', event); };
  const blur = () => { stopDrag('cancel'); leave(); };
  // Capture phase wins over OrbitControls regardless of its listener registration order.
  canvas.addEventListener('pointerdown', down, true);
  canvas.addEventListener('pointerup', up, true);
  canvas.addEventListener('pointermove', move, true);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointercancel', cancel, true);
  canvas.addEventListener('lostpointercapture', captureLost);
  window.addEventListener('blur', blur);
  const lost = event => {
    event.preventDefault(); stopDrag('cancel'); contextLost = true;
    notice.textContent = 'The 3D graphics context was interrupted. The lesson controls remain available; the view will resume if graphics recover.';
    container.append(notice);
  };
  const restored = () => { contextLost = false; notice.remove(); resize(); };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(container);
  if (!observer) window.addEventListener('resize', resize);

  function update(state = {}, metrics = {}, dtSeconds = 0) {
    if (disposed || contextLost) return;
    const dt = Math.max(0, Math.min(0.1, Number.isFinite(dtSeconds) ? dtSeconds : 0));
    if (state.playing !== false && !reducedMotion) time += dt;
    if (exploded !== Boolean(state.exploded)) {
      exploded = Boolean(state.exploded); fitCamera(false);
    }
    explosion = reducedMotion ? Number(exploded) : THREE.MathUtils.lerp(explosion, Number(exploded), 1 - Math.exp(-dt * SCENE_LOOK.interaction.fadeRatePerSecond));
    if (Math.abs(explosion - (exploded ? 1 : 0)) < 0.001) explosion = exploded ? 1 : 0;
    parts.forEach(group => group.position.copy(group.userData.rest).addScaledVector(group.userData.offset, explosion));
    accelerator.position.x = 0.18 + explosion * 0.24;
    acceleratorRing.position.x = accelerator.position.x;
    gridSpacers.forEach(spacer => { spacer.position.x = accelerator.position.x / 2; spacer.scale.y = accelerator.position.x / 0.18; });
    if (Math.abs(lastConnections - explosion) > 0.0001) { updateConnections(); lastConnections = explosion; }
    selected = parts.has(state.selected) ? state.selected : 'chamber';
    shaded.forEach(({ id, mat }) => {
      mat.emissiveIntensity = (id === selected ? SCENE_LOOK.interaction.selectedTint : 0) + (id === hovered ? SCENE_LOOK.interaction.hoverTint : 0);
    });
    flows.visible = state.flow !== false;
    const particleDim = state.lens === 'parts' ? SCENE_LOOK.interaction.partsViewParticleDim : 1;
    gasMaterial.opacity = state.lens === 'parts' ? SCENE_LOOK.interaction.partsViewGasDim : 1;
    ionMaterial.opacity = electronMaterial.opacity = powerMaterial.opacity = particleDim;
    tailMaterial.opacity = particleDim;
    forces.visible = state.lens === 'forces';
    if (forces.visible) {
      const thrustMN = Number.isFinite(metrics.thrustMN) ? metrics.thrustMN : calculate(state).thrustMN;
      // Bound the illustration to the model's space; the readout retains the exact physical thrust.
      const arrowLength = Math.min(thrustLook.maxLength, thrustLook.length(thrustMN));
      thrustShaft.scale.y = Math.max(0, arrowLength - 0.25);
      thrustShaft.position.x = -(arrowLength - 0.25) / 2;
      thrustHead.position.x = -arrowLength + 0.125;
    }
    const exhaust = Math.max(10, Math.min(60, Number(state.exhaustKms) || 30));
    currentExhaustKms = exhaust;
    const power = Math.max(0.2, Math.min(5, Number(state.powerKw) || 1));
    const massFlow = Number.isFinite(metrics.massFlowMgS) ? metrics.massFlowMgS : calculate(state).massFlowMgS;
    // Rates are perceptually bounded: direction/trends only, not represented atom counts.
    const flowRate = Math.max(0.3, Math.min(3, Math.sqrt(Math.max(0, massFlow) / 1.333)));
    gasDots.forEach((dot, i) => dot.position.copy(gasCurve.getPoint((time * 0.2 * flowRate + i / gasDots.length) % 1)));
    chamberNeutrals.forEach((dot, i) => {
      const t = (time * 0.28 * flowRate + i / chamberNeutrals.length) % 1;
      dot.position.copy(endpoint(chamber, -0.73 + t * 0.91, 0.19 * Math.sin(i * 2.2), 0.21 * Math.cos(i * 2.2)));
    });
    const gridExit = grids.position.x + accelerator.position.x + 0.035;
    const gridEntry = grids.position.x + 0.025;
    const ionStart = chamber.position.x - 0.05;
    const entrySpeed = 0.7;
    const exitSpeed = SCENE_LOOK.particles.ions.screenSpeed(exhaust);
    const entryTime = (gridEntry - ionStart) / entrySpeed;
    const accelerationTime = 2 * (gridExit - gridEntry) / (entrySpeed + exitSpeed);
    const length = beamLength(exhaust);
    const travelTime = entryTime + accelerationTime + length / exitSpeed;
    const tailPositions = tailGeometry.attributes.position.array, tailColors = tailGeometry.attributes.color.array;
    const tailLength = SCENE_LOOK.particles.ions.tail(exitSpeed);
    ions.forEach((dot, i) => {
      const elapsed = (time + (dot.userData.slot / 5 + dot.userData.lane * 0.071) * travelTime) % travelTime;
      const lane = dot.userData.lane;
      dot.visible = dot.userData.slot < Math.max(1, Math.round(2.5 * flowRate));
      let x;
      if (elapsed < entryTime) x = ionStart + elapsed * entrySpeed;
      else if (elapsed < entryTime + accelerationTime) {
        const t = elapsed - entryTime;
        x = gridEntry + entrySpeed * t + 0.5 * (exitSpeed - entrySpeed) / accelerationTime * t * t;
      } else x = gridExit + (elapsed - entryTime - accelerationTime) * exitSpeed;
      // Acceleration occurs between the grids; downstream ions coast in this schematic.
      dot.position.set(x, chamber.position.y + (Math.floor(lane / 3) - 1) * 0.18, (lane % 3 - 1) * 0.18);
      const k = i * 6, visible = dot.visible && x > gridExit;
      tailPositions.set([x - (visible ? tailLength : 0), dot.position.y, dot.position.z, x, dot.position.y, dot.position.z], k);
      tailColors.set([0, 0, 0, visible ? tailColor.r : 0, visible ? tailColor.g : 0, visible ? tailColor.b : 0], k);
    });
    tailGeometry.attributes.position.needsUpdate = true;
    tailGeometry.attributes.color.needsUpdate = true;
    electrons.forEach((dot, i) => dot.position.copy(neutralizerCurve.getPoint((time * 0.62 + i / electrons.length) % 1)));
    powerDots.forEach((dot, i) => dot.position.copy(powerCurves[i % 3].getPoint((time * (0.25 + power * 0.06) + Math.floor(i / 3) * 0.5) % 1)));
    internalElectrons.forEach((dot, i) => {
      const a = time * 1.6 + i * 1.256;
      dot.position.copy(endpoint(chamber, -0.26 + Math.sin(a * 1.3) * 0.29, Math.cos(a) * 0.28, Math.sin(a) * 0.3));
    });
    const brightnessLook = SCENE_LOOK.beam.brightness;
    const brightness = THREE.MathUtils.clamp(brightnessLook.base + brightnessLook.gain * Math.sqrt(massFlow / brightnessLook.referenceMassFlowMgS), brightnessLook.min, brightnessLook.max);
    beam.position.set(gridExit, chamber.position.y, 0);
    beamCore.scale.x = beamHalo.scale.x = length;
    beamHandle.position.set(gridExit + length, chamber.position.y, 0);
    handleMaterial.opacity = beamHovered || dragging ? handleLook.opacityHover : handleLook.opacityIdle;
    const previous = state.previousBeam;
    previousBeam.visible = Boolean(previous && Number.isFinite(previous.opacity) && previous.opacity > 0 && previous.state);
    if (previousBeam.visible) {
      const oldExhaust = THREE.MathUtils.clamp(Number(previous.state.exhaustKms) || exhaust, ...RANGES.exhaustKms);
      previousBeam.position.copy(beam.position); previousBeam.scale.x = beamLength(oldExhaust);
      const oldMassFlow = Number.isFinite(previous.metrics?.massFlowMgS) ? previous.metrics.massFlowMgS : calculate(previous.state).massFlowMgS;
      const oldBrightness = THREE.MathUtils.clamp(brightnessLook.base + brightnessLook.gain * Math.sqrt(oldMassFlow / brightnessLook.referenceMassFlowMgS), brightnessLook.min, brightnessLook.max);
      previousMaterial.opacity = previousLook.intensity * Math.min(1, oldBrightness) * THREE.MathUtils.clamp(previous.opacity, 0, 1);
    }
    for (const [mat, look] of [[beamCoreMaterial, SCENE_LOOK.beam.core], [beamHaloMaterial, SCENE_LOOK.beam.halo]]) {
      mat.uniforms.uI.value = look.intensity * brightness * particleDim;
      mat.uniforms.uTime.value = time;
      mat.uniforms.uFlow.value = exitSpeed;
    }
    plasma.visible = state.flow !== false;
    plasmaMaterial.uniforms.uI.value = plasmaLook.intensity(power) * particleDim;
    lights.plasma.position.copy(chamber.position);
    lights.plasma.intensity = state.flow === false ? 0 : SCENE_LOOK.lights.plasma.intensity(power);
    lights.beam.position.set(gridExit + Math.min(length, 2) / 2, chamber.position.y, 0);
    lights.beam.intensity = state.flow === false ? 0 : SCENE_LOOK.lights.beam.intensity(brightness);
    controls.update();
    refreshAnchors();
    renderScene();
  }

  function dispose() {
    if (disposed) return;
    stopDrag('cancel');
    disposed = true;
    observer?.disconnect(); window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointerdown', down, true); canvas.removeEventListener('pointerup', up, true);
    canvas.removeEventListener('pointermove', move, true); canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('pointercancel', cancel, true);
    canvas.removeEventListener('lostpointercapture', captureLost);
    window.removeEventListener('blur', blur);
    canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored);
    controls.dispose();
    motionPreference.removeEventListener('change', motionChanged);
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(mat => mat.dispose());
    textures.forEach(texture => texture.dispose());
    environment.dispose();
    composer.passes.forEach(pass => pass.dispose?.());
    composer.dispose();
    bloomComposer.passes.forEach(pass => pass.dispose?.());
    bloomComposer.dispose();
    bloomMask.dispose();
    renderer.dispose(); renderer.forceContextLoss();
    canvas.remove(); notice.remove(); scene.clear();
  }
  resetCamera();
  update({ selected: 'chamber', playing: false }, {}, 0);
  return { update, resetCamera, resize, dispose, getAnchors };
}
