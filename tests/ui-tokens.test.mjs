import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNumericToken } from '../src/ui-tokens.js';

test('duration tokens preserve milliseconds when CSS minification changes their unit', () => {
  for (const [unminified, minified, milliseconds] of [
    ['4000ms', '4s', 4000],
    ['12000ms', '12s', 12000],
    ['1500ms', '1.5s', 1500],
    ['3000ms', '3s', 3000],
    ['160ms', '.16s', 160],
  ]) {
    assert.equal(parseNumericToken(unminified), milliseconds);
    assert.equal(parseNumericToken(minified), milliseconds);
    assert.equal(parseNumericToken(`  ${minified}  `), milliseconds);
  }
});

test('dimension and unitless tokens keep their numeric scale', () => {
  assert.equal(parseNumericToken('520px'), 520);
  assert.equal(parseNumericToken('10.5px'), 10.5);
  assert.equal(parseNumericToken(' .55 '), .55);
  assert.equal(parseNumericToken('0'), 0);
});

test('absent and non-numeric tokens remain detectable as invalid numbers', () => {
  assert.ok(Number.isNaN(parseNumericToken('')));
  assert.ok(Number.isNaN(parseNumericToken('   ')));
  assert.ok(Number.isNaN(parseNumericToken('undefined')));
});
