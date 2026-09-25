import test from 'node:test';
import assert from 'node:assert/strict';
import { createComparison } from '../src/comparison.js';
import { DEFAULT_STATE, normalizeState } from '../src/model.js';

const state = patch => normalizeState({ ...DEFAULT_STATE, ...patch });
const comparison = () => createComparison({ holdMs: 12000, fadeMs: 1500 });

test('presentation changes and bounded numeric no-ops do not start a comparison', () => {
  const history = comparison();
  const initial = state({ exhaustKms: 60 });
  assert.equal(history.snapshot(0), null);
  assert.equal(history.record(initial, { ...initial, selected: 'grids', exploded: true, flow: false, playing: false }, 100), false);
  assert.equal(history.record(initial, normalizeState({ ...initial, exhaustKms: 600 }), 200), false);
  assert.equal(history.snapshot(300), null);
});

test('one atomic multi-parameter update saves a complete immutable before-state', () => {
  const history = comparison();
  const before = state({ powerKw: 2, exhaustKms: 30, efficiency: .6 });
  const after = state({ powerKw: 3, exhaustKms: 60, efficiency: .8 });
  assert.equal(history.record(before, after, 100), true);
  const saved = history.snapshot(100);
  assert.deepEqual(saved.state, before);
  assert.equal(saved.metrics.thrustMN, 80);
  assert.equal(saved.metrics.usefulPowerW, 1200);
  before.powerKw = 5;
  after.exhaustKms = 10;
  assert.equal(history.snapshot(100).state.powerKw, 2);
  assert.equal(history.snapshot(100).state.exhaustKms, 30);
  assert.ok(Object.isFrozen(saved.state));
  assert.ok(Object.isFrozen(saved.metrics));
  assert.throws(() => { saved.state.exhaustKms = 10; }, TypeError);
  assert.throws(() => { saved.metrics.thrustMN = 999; }, TypeError);
});

test('a continuous gesture preserves its first state and starts its hold on release', () => {
  const history = comparison();
  const start = state({ powerKw: 2, exhaustKms: 30 });
  const middle = state({ powerKw: 2, exhaustKms: 45 });
  const end = state({ powerKw: 2, exhaustKms: 60 });
  history.begin(start);
  start.exhaustKms = 20;
  history.record(state({ powerKw: 2, exhaustKms: 30 }), middle, 1000);
  history.begin(middle); // duplicate pointer/key start must not move the baseline
  history.record(middle, end, 20000);
  assert.equal(history.snapshot(50000).state.exhaustKms, 30);
  assert.equal(history.snapshot(50000).metrics.thrustMN, 80);
  assert.equal(history.snapshot(50000).opacity, 1);
  history.end(50000);
  assert.equal(history.snapshot(62000).opacity, 1);
  assert.equal(history.snapshot(62750).opacity, .5);
  assert.equal(history.snapshot(63500), null);
});

test('atomic comparisons hold for twelve seconds then fade for one and a half', () => {
  const history = comparison();
  history.record(state({}), state({ exhaustKms: 60 }), 500);
  assert.equal(history.snapshot(500).opacity, 1);
  assert.equal(history.snapshot(12500).opacity, 1);
  assert.equal(history.snapshot(12875).opacity, .75);
  assert.equal(history.snapshot(13250).opacity, .5);
  assert.equal(history.snapshot(13625).opacity, .25);
  assert.equal(history.snapshot(14000), null);
  assert.equal(history.snapshot(20000), null);
});

test('no-op gestures and later presentation changes cannot refresh an old comparison', () => {
  const history = comparison();
  const first = state({}), current = state({ exhaustKms: 60 });
  history.record(first, current, 0);
  history.begin(current);
  history.record(current, { ...current, selected: 'tank' }, 10000);
  history.end(12000);
  assert.equal(history.snapshot(12750).opacity, .5);
  assert.equal(history.record(current, { ...current }, 13000), false);
  assert.equal(history.snapshot(13500), null);
});

test('a new physical change replaces the previous baseline with its own starting point', () => {
  const history = comparison();
  const initial = state({}), middle = state({ exhaustKms: 60 });
  const latest = state({ exhaustKms: 60, powerKw: 2 });
  history.record(initial, middle, 0);
  history.record(middle, latest, 500);
  assert.deepEqual(history.snapshot(500).state, middle);
  assert.equal(history.snapshot(500).metrics.thrustMN, 20);
  assert.equal(history.snapshot(12500).opacity, 1);
  history.begin(latest);
  history.record(latest, state({ exhaustKms: 10, powerKw: 2 }), 13000);
  history.end(14000);
  assert.deepEqual(history.snapshot(14000).state, latest);
  assert.equal(history.snapshot(14000).metrics.thrustMN, 40);
});
