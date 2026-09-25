import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_STATE, normalizeState, calculate } from '../src/model.js';

const PARTS = ['tank', 'ppu', 'chamber', 'grids', 'neutralizer'];
const KEYS = ['powerKw', 'exhaustKms', 'efficiency', 'exploded', 'flow', 'playing', 'selected'];
const withState = patch => ({ ...DEFAULT_STATE, ...patch });
function close(actual, expected, label = '') {
  assert.ok(Number.isFinite(actual), `${label}: expected finite value, got ${actual}`);
  const tolerance = Math.max(1e-12, Math.abs(expected) * 1e-10);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${label}: ${actual} != ${expected} (tolerance ${tolerance})`);
}
function validState(state) {
  assert.deepEqual(Object.keys(state).sort(), [...KEYS].sort(), 'only allowlisted state keys');
  for (const [key, low, high] of [['powerKw', .2, 5], ['exhaustKms', 10, 60], ['efficiency', .2, .8]]) {
    assert.equal(typeof state[key], 'number', `${key} type`);
    assert.ok(Number.isFinite(state[key]) && state[key] >= low && state[key] <= high, `${key} range`);
  }
  for (const key of ['exploded', 'flow', 'playing']) assert.equal(typeof state[key], 'boolean', key);
  assert.ok(PARTS.includes(state.selected), 'selection is a real component');
}

test('default example has correct SI conversions and the 100 N s comparison', () => {
  assert.equal(DEFAULT_STATE.powerKw, 1);
  assert.equal(DEFAULT_STATE.exhaustKms, 30);
  assert.equal(DEFAULT_STATE.efficiency, .6);
  assert.equal(DEFAULT_STATE.selected, 'chamber');
  validState(normalizeState({}));
  const m = calculate(DEFAULT_STATE);
  close(m.usefulPowerW, 600, 'useful watts');
  close(m.lossW, 400, 'unconverted watts');
  close(m.thrustMN, 40, 'millinewtons');
  close(m.massFlowMgS, 4 / 3, 'milligrams per second');
  close(m.impulseNs, 100, 'target newton seconds');
  close(m.propellantG, 10 / 3, 'grams for target');
  close(m.burnSeconds, 2500, 'seconds for target');
});

test('reported momentum, kinetic power, and input-energy balance conserve independently', () => {
  for (const powerKw of [.2, 1, 5]) for (const exhaustKms of [10, 30, 60]) for (const efficiency of [.2, .8]) {
    const m = calculate(withState({ powerKw, exhaustKms, efficiency }));
    const velocity = exhaustKms * 1000;
    const kgPerSecond = m.massFlowMgS / 1e6;
    const newtons = m.thrustMN / 1000;
    close(.5 * kgPerSecond * velocity ** 2, m.usefulPowerW, 'exhaust kinetic power');
    close(kgPerSecond * velocity, newtons, 'momentum per second');
    close(m.usefulPowerW + m.lossW, powerKw * 1000, 'input energy');
    close(m.usefulPowerW / (powerKw * 1000), efficiency, 'propulsion efficiency');
    close(newtons * m.burnSeconds, m.impulseNs, 'integrated thrust');
    close(kgPerSecond * m.burnSeconds * 1000, m.propellantG, 'integrated mass flow');
    close(m.propellantG / 1000 * velocity, m.impulseNs, 'propellant momentum');
    for (const key of ['usefulPowerW', 'lossW', 'thrustMN', 'massFlowMgS', 'impulseNs', 'propellantG', 'burnSeconds']) {
      assert.ok(Number.isFinite(m[key]) && m[key] > 0, `${key} finite and positive`);
    }
  }
});

test('doubling exhaust speed quarters mass flow and halves thrust at fixed power and efficiency', () => {
  for (const exhaustKms of [15, 30]) {
    const slow = calculate(withState({ exhaustKms }));
    const fast = calculate(withState({ exhaustKms: exhaustKms * 2 }));
    close(fast.massFlowMgS / slow.massFlowMgS, .25, 'flow ratio');
    close(fast.thrustMN / slow.thrustMN, .5, 'thrust ratio');
    close(fast.usefulPowerW, slow.usefulPowerW, 'unchanged useful power');
    close(fast.lossW, slow.lossW, 'unchanged losses');
  }
});

test('doubling power doubles thrust and mass flow without changing the fixed-impulse propellant', () => {
  for (const powerKw of [.2, 2.5]) {
    const a = calculate(withState({ powerKw }));
    const b = calculate(withState({ powerKw: powerKw * 2 }));
    close(b.thrustMN / a.thrustMN, 2);
    close(b.massFlowMgS / a.massFlowMgS, 2);
    close(b.burnSeconds / a.burnSeconds, .5);
    close(b.propellantG, a.propellantG);
  }
});

test('equal total impulse at twice the exhaust speed requires half the mass and twice the time', () => {
  const a = calculate(withState({ exhaustKms: 20 }));
  const b = calculate(withState({ exhaustKms: 40 }));
  close(a.impulseNs, b.impulseNs);
  close(b.propellantG / a.propellantG, .5);
  close(b.burnSeconds / a.burnSeconds, 2);
});

test('efficiency changes useful power and firing time, but not mass for fixed impulse and exhaust speed', () => {
  const a = calculate(withState({ efficiency: .3 }));
  const b = calculate(withState({ efficiency: .6 }));
  close(b.usefulPowerW / a.usefulPowerW, 2);
  close(b.thrustMN / a.thrustMN, 2);
  close(b.massFlowMgS / a.massFlowMgS, 2);
  close(b.burnSeconds / a.burnSeconds, .5);
  close(b.propellantG, a.propellantG);
  assert.ok(b.lossW < a.lossW);
});

test('view controls and selected component cannot change the underlying physical result', () => {
  const baseline = calculate(DEFAULT_STATE);
  for (const selected of PARTS) {
    const result = calculate(withState({ exploded: true, flow: false, playing: false, selected }));
    for (const key of ['usefulPowerW', 'lossW', 'thrustMN', 'massFlowMgS', 'impulseNs', 'propellantG', 'burnSeconds']) {
      close(result[key], baseline[key], key);
    }
  }
});

test('normalization clamps finite out-of-range values at documented bounds', () => {
  const low = normalizeState({ powerKw: -100, exhaustKms: -100, efficiency: -100 });
  const high = normalizeState({ powerKw: 1e100, exhaustKms: 1e100, efficiency: 1e100 });
  assert.deepEqual([low.powerKw, low.exhaustKms, low.efficiency], [.2, 10, .2]);
  assert.deepEqual([high.powerKw, high.exhaustKms, high.efficiency], [5, 60, .8]);
  validState(low); validState(high);
});

test('normalization keeps every valid state value, including false boolean values', () => {
  for (const selected of PARTS) {
    const input = { powerKw: 2.7, exhaustKms: 47, efficiency: .43, exploded: true, flow: false, playing: false, selected };
    assert.deepEqual(normalizeState(input), input);
  }
});

test('bad numeric, boolean, and component inputs cannot escape the valid state domain', () => {
  for (const bad of [NaN, Infinity, -Infinity, null, undefined, 'nonsense', '', {}, [], true]) {
    const state = normalizeState({ powerKw: bad, exhaustKms: bad, efficiency: bad, exploded: bad, flow: bad, playing: bad, selected: bad });
    validState(state);
    const metrics = calculate(state);
    for (const key of ['usefulPowerW', 'lossW', 'thrustMN', 'massFlowMgS', 'propellantG', 'burnSeconds']) {
      assert.ok(Number.isFinite(metrics[key]) && metrics[key] > 0, key);
    }
  }
  for (const selected of ['', '__proto__', 'constructor', '<script>', 'hall-channel']) {
    const state = normalizeState({ selected });
    assert.equal(state.selected, DEFAULT_STATE.selected);
  }
});

test('normalization handles absent/non-object input and discards unexpected keys', () => {
  for (const input of [undefined, null, 42, 'arbitrary input', []]) validState(normalizeState(input));
  const malicious = JSON.parse('{"powerKw":2,"script":"alert(1)","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}');
  const state = normalizeState(malicious);
  validState(state);
  assert.equal(state.powerKw, 2);
  assert.equal(Object.hasOwn(state, 'script'), false);
  assert.equal(Object.hasOwn(state, '__proto__'), false);
  assert.equal(Object.hasOwn(state, 'constructor'), false);
  assert.equal(({}).polluted, undefined);
});

test('model functions preserve inputs and normalization is idempotent', () => {
  const input = Object.freeze(withState({ powerKw: 2.4, exhaustKms: 42, selected: 'grids' }));
  const original = { ...input };
  const normalized = normalizeState(input);
  calculate(input);
  assert.deepEqual(input, original);
  assert.deepEqual(normalizeState(normalized), normalized);
});

test('ideal singly charged xenon voltage and current match an independent reference case', () => {
  const m = calculate(withState({ powerKw: 2, exhaustKms: 30, efficiency: .6 }));
  // Rounded physical reference: 131.293-u Xe+ at 30 km/s has about 612.34 eV
  // per ion. The voltage is ideal acceleration potential, not a hardware spec.
  assert.ok(Math.abs(m.gridVoltageV - 612.34) < .1, `unexpected Xe+ voltage ${m.gridVoltageV}`);
  assert.ok(Math.abs(m.beamCurrentA - 1.9597) < .001, `unexpected Xe+ current ${m.beamCurrentA}`);
  const doubledSpeed = calculate(withState({ powerKw: 2, exhaustKms: 60, efficiency: .6 }));
  close(doubledSpeed.gridVoltageV / m.gridVoltageV, 4, 'voltage speed-squared ratio');
  close(doubledSpeed.beamCurrentA / m.beamCurrentA, .25, 'current at fixed kinetic power');
});

test('electrical beam power agrees with kinetic beam power across the supported domain', () => {
  for (const powerKw of [.2, 1, 5]) for (const exhaustKms of [10, 30, 60]) for (const efficiency of [.2, .8]) {
    const m = calculate(withState({ powerKw, exhaustKms, efficiency }));
    assert.ok(Number.isFinite(m.gridVoltageV) && m.gridVoltageV > 0);
    assert.ok(Number.isFinite(m.beamCurrentA) && m.beamCurrentA > 0);
    close(m.gridVoltageV * m.beamCurrentA, m.usefulPowerW, 'voltage times beam current');
    const halfPower = calculate(withState({ powerKw: powerKw / 2, exhaustKms, efficiency }));
    if (powerKw / 2 >= .2) {
      close(m.gridVoltageV, halfPower.gridVoltageV, 'voltage independent of total power');
      close(m.beamCurrentA / halfPower.beamCurrentA, 2, 'current proportional to power');
    }
  }
});
