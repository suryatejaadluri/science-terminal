import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Illustrative, open-section gridded ion thruster, not a field/particle solver.
// Mechanism: NASA Ion Propulsion fact sheet PS-01628, pp. 1–2:
// https://www.nasa.gov/wp-content/uploads/2015/08/ionpropfact_sheet_ps-01628.pdf
// Deliberately omit detailed magnetic confinement, regulation and thermal hardware.
export function createThrusterScene(container, onSelect = () => {}) {
  const notice = document.createElement('div');
  notice.setAttribute('role', 'status');
  notice.style.cssText = 'padding:24px;color:#eef1e8;font:14px/1.6 system-ui;';
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch {
    notice.textContent = 'The 3D assembly needs WebGL. Component descriptions and the lesson controls remain available.';
    container.append(notice);
    return { update() {}, resetCamera() {}, resize() {}, dispose() { notice.remove(); } };
  }

  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  canvas.setAttribute('aria-label', 'Gridded ion thruster assembly. Drag to orbit, pinch or scroll to zoom, and click a component to inspect it. Equivalent component controls are provided beside the view.');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x101719, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  container.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 3.4, -3.4, 0.05, 70);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.enablePan = false;
  controls.minZoom = 0.6;
  controls.maxZoom = 3.8;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI * 0.84;
  controls.autoRotate = false;
  scene.add(new THREE.HemisphereLight(0xe8f2e8, 0x26302e, 2.0));
  const key = new THREE.DirectionalLight(0xf2f0dd, 3.7);
  key.position.set(2, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xa6d4bc, 2.5);
  rim.position.set(-4, 2, -4); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xecb780, 1.1);
  fill.position.set(5, -2, 1); scene.add(fill);

  const assembly = new THREE.Group(); scene.add(assembly);
  const parts = new Map();
  const geometries = new Set();
  const materials = new Set();
  const shaded = [];
  let disposed = false;
  let contextLost = false;
  let time = 0;
  let explosion = 0;
  let exploded = false;
  let selected = 'chamber';
  let hovered = null;
  let lastConnections = -1;
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

  function material(color, metalness = 0.5, roughness = 0.4, extra = {}) {
    const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
    materials.add(mat); return mat;
  }
  function basic(color, extra = {}) {
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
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
  function partMaterial(id, color, metalness = 0.5, roughness = 0.4, extra = {}) {
    const mat = material(color, metalness, roughness, extra);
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
  const dark = material(0x263534, 0.55, 0.4);
  const ceramic = material(0xe6e3d0, 0.1, 0.6);
  const fastener = material(0x789187, 0.8, 0.3);
  const gasMaterial = basic(0xecb780);
  const ionMaterial = basic(0xa6d4bc);
  const electronMaterial = basic(0xecf4ee);
  const powerMaterial = basic(0x98afdc);

  const tank = part('tank', [-2.5, 0.25, -0.12], [-0.85, 0.3, -0.06]);
  const tankMetal = partMaterial('tank', 0x70877d, 0.72, 0.31);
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
  const ppuMetal = partMaterial('ppu', 0x4a6059, 0.65, 0.38);
  box(ppu, [1.14, 0.55, 0.78], ppuMetal, [0, 0, 0]);
  box(ppu, [1.18, 0.05, 0.82], dark, [0, -0.3, 0]);
  for (let i = 0; i < 8; i++) box(ppu, [0.045, 0.16, 0.73], ppuMetal, [-0.48 + i * 0.137, 0.34, 0]);
  for (const z of [-0.23, 0, 0.23]) cylinder(ppu, 0.055, 0.12, ceramic, [0.61, 0, z]);
  for (const x of [-0.46, 0.46]) for (const z of [-0.29, 0.29]) {
    const bolt = cylinder(ppu, 0.03, 0.035, fastener, [x, 0.297, z]);
    bolt.rotation.z = 0;
  }

  const chamber = part('chamber', [0, 0.13, 0], [-0.16, 0, 0]);
  const chamberMetal = partMaterial('chamber', 0x75877e, 0.65, 0.4, { side: THREE.DoubleSide });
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
  const screenMetal = partMaterial('grids', 0xa6d4bc, 0.65, 0.36);
  const accelMetal = partMaterial('grids', 0xd1a576, 0.72, 0.34);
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
  const neutralizerMetal = partMaterial('neutralizer', 0xb9bbab, 0.65, 0.38);
  cylinder(neutralizer, 0.13, 0.54, neutralizerMetal);
  cylinder(neutralizer, 0.16, 0.15, ceramic, [-0.26, 0, 0]);
  cylinder(neutralizer, 0.073, 0.16, dark, [0.34, 0, 0]);
  ring(neutralizer, 0.076, 0.018, accelMetal, [0.43, 0, 0]);
  box(neutralizer, [0.26, 0.25, 0.12], dark, [-0.14, -0.23, 0]);

  // Sparse guide lines provide orientation; they are not a vacuum-chamber model.
  const floor = new THREE.GridHelper(12, 24, 0x304038, 0x202d29);
  floor.position.set(0, -2.27, -0.5);
  floor.material.transparent = true; floor.material.opacity = 0.2;
  materials.add(floor.material); geometries.add(floor.geometry); scene.add(floor);

  const links = new THREE.Group(); assembly.add(links);
  const tubeMaterial = material(0x977c5c, 0.5, 0.4);
  const wireMaterial = material(0x35473f, 0.4, 0.55);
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
  const sphere = new THREE.SphereGeometry(0.035, 10, 8);
  const ionShape = new THREE.SphereGeometry(0.029, 10, 8);
  const electronShape = new THREE.SphereGeometry(0.023, 8, 6);
  const gasDots = Array.from({ length: 7 }, () => mesh(flows, sphere, gasMaterial));
  const chamberNeutrals = Array.from({ length: 4 }, () => mesh(flows, sphere, gasMaterial));
  const ions = Array.from({ length: 45 }, (_, i) => {
    const dot = mesh(flows, ionShape, ionMaterial);
    dot.userData.lane = i % 9; dot.userData.slot = Math.floor(i / 9); return dot;
  });
  const electrons = Array.from({ length: 8 }, () => mesh(flows, electronShape, electronMaterial));
  const powerDots = Array.from({ length: 6 }, () => mesh(flows, electronShape, powerMaterial));
  const internalElectrons = Array.from({ length: 5 }, () => mesh(flows, electronShape, electronMaterial));

  function fitCamera(reset = false) {
    const width = Math.max(1, container.clientWidth || 650);
    const height = Math.max(1, container.clientHeight || 430);
    const center = exploded ? v3(0.28, -0.04, 0) : v3(0.15, -0.06, 0);
    const direction = reset ? v3(3.1, 2.8, 8.5).normalize() : camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(direction, 16);
    camera.lookAt(center); camera.updateMatrixWorld();
    const min = exploded ? v3(-4.15, -2.12, -0.9) : v3(-3.3, -1.53, -0.85);
    const max = exploded ? v3(4.9, 1.9, 1.1) : v3(3.55, 1.48, 0.95);
    let x = 0, y = 0;
    for (const xx of [min.x, max.x]) for (const yy of [min.y, max.y]) for (const zz of [min.z, max.z]) {
      const projected = v3(xx, yy, zz).applyMatrix4(camera.matrixWorldInverse);
      x = Math.max(x, Math.abs(projected.x)); y = Math.max(y, Math.abs(projected.y));
    }
    const aspect = width / height;
    const halfY = Math.max(y, x / aspect) * 1.08;
    camera.left = -halfY * aspect; camera.right = halfY * aspect;
    camera.top = halfY; camera.bottom = -halfY;
    if (reset) camera.zoom = 1;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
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
  const down = event => { if (event.button === 0) pointerDown = { x: event.clientX, y: event.clientY, id: event.pointerId }; };
  const up = event => {
    if (pointerDown?.id === event.pointerId && Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) < 6) {
      const id = hit(event); if (id) onSelect(id);
    }
    pointerDown = null;
  };
  const move = event => { hovered = hit(event); canvas.style.cursor = hovered ? 'pointer' : 'grab'; };
  const leave = () => { hovered = null; pointerDown = null; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointercancel', leave);
  const lost = event => {
    event.preventDefault(); contextLost = true;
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
    if (state.playing !== false) time += dt;
    if (exploded !== Boolean(state.exploded)) {
      exploded = Boolean(state.exploded); fitCamera(false);
    }
    explosion = THREE.MathUtils.lerp(explosion, exploded ? 1 : 0, 1 - Math.exp(-dt * 8));
    if (Math.abs(explosion - (exploded ? 1 : 0)) < 0.001) explosion = exploded ? 1 : 0;
    parts.forEach(group => group.position.copy(group.userData.rest).addScaledVector(group.userData.offset, explosion));
    accelerator.position.x = 0.18 + explosion * 0.24;
    acceleratorRing.position.x = accelerator.position.x;
    gridSpacers.forEach(spacer => { spacer.position.x = accelerator.position.x / 2; spacer.scale.y = accelerator.position.x / 0.18; });
    if (Math.abs(lastConnections - explosion) > 0.0001) { updateConnections(); lastConnections = explosion; }
    selected = parts.has(state.selected) ? state.selected : 'chamber';
    shaded.forEach(({ id, mat }) => {
      mat.emissive.setHex(id === selected ? 0x4e8061 : id === hovered ? 0x365041 : 0x000000);
      mat.emissiveIntensity = id === selected ? 0.3 : 0.2;
    });
    flows.visible = state.flow !== false;
    const exhaust = Math.max(10, Math.min(60, Number(state.exhaustKms) || 30));
    const power = Math.max(0.2, Math.min(5, Number(state.powerKw) || 1));
    const eta = Math.max(0.2, Math.min(0.8, Number(state.efficiency) || 0.6));
    const massFlow = Number.isFinite(metrics.massFlowMgS) ? metrics.massFlowMgS : 2 * power * 1000 * eta / (exhaust * 1000) ** 2 * 1e6;
    // Rates are perceptually bounded: direction/trends only, not represented atom counts.
    const flowRate = Math.max(0.3, Math.min(3, Math.sqrt(Math.max(0, massFlow) / 1.333)));
    gasDots.forEach((dot, i) => dot.position.copy(gasCurve.getPoint((time * 0.2 * flowRate + i / gasDots.length) % 1)));
    chamberNeutrals.forEach((dot, i) => {
      const t = (time * 0.28 * flowRate + i / 4) % 1;
      dot.position.copy(endpoint(chamber, -0.73 + t * 0.91, 0.19 * Math.sin(i * 2.2), 0.21 * Math.cos(i * 2.2)));
    });
    const gridExit = grids.position.x + accelerator.position.x + 0.035;
    const gridEntry = grids.position.x + 0.025;
    const ionStart = chamber.position.x - 0.05;
    const entrySpeed = 0.7;
    const exitSpeed = 1.2 + exhaust * 0.065;
    const entryTime = (gridEntry - ionStart) / entrySpeed;
    const accelerationTime = 2 * (gridExit - gridEntry) / (entrySpeed + exitSpeed);
    const travelTime = entryTime + accelerationTime + 1.95 / exitSpeed;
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
    });
    electrons.forEach((dot, i) => dot.position.copy(neutralizerCurve.getPoint((time * 0.62 + i / electrons.length) % 1)));
    powerDots.forEach((dot, i) => dot.position.copy(powerCurves[i % 3].getPoint((time * (0.25 + power * 0.06) + Math.floor(i / 3) * 0.5) % 1)));
    internalElectrons.forEach((dot, i) => {
      const a = time * 1.6 + i * 1.256;
      dot.position.copy(endpoint(chamber, -0.26 + Math.sin(a * 1.3) * 0.29, Math.cos(a) * 0.28, Math.sin(a) * 0.3));
    });
    controls.update();
    renderer.render(scene, camera);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    observer?.disconnect(); window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('pointercancel', leave);
    canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored);
    controls.dispose();
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(mat => mat.dispose());
    renderer.dispose(); renderer.forceContextLoss();
    canvas.remove(); notice.remove(); scene.clear();
  }
  resetCamera();
  update({ selected: 'chamber', playing: false }, {}, 0);
  return { update, resetCamera, resize, dispose };
}
