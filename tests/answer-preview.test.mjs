import test from 'node:test';
import assert from 'node:assert/strict';
import { openingSentence } from '../src/answer-preview.js';

test('decimal physical quantities do not split an opening sentence', () => {
  const first = 'At 30.5 km/s and 2.0 kW, the beam produces 78.7 mN.';
  assert.equal(openingSentence(`${first} Doubling speed changes the result.`), first);
});

test('empty and absent answers produce no preview', () => {
  for (const input of ['', ' \n\t ', null, undefined]) assert.equal(openingSentence(input), '');
});

test('a complete single sentence retains its exact wording and punctuation', () => {
  const sentence = 'The grid applies an electric field—ions accelerate through it!';
  assert.equal(openingSentence(sentence), sentence);
  assert.equal(openingSentence(`  ${sentence}\n`), sentence);
});

test('a paragraph boundary limits the preview without joining unrelated paragraphs', () => {
  const first = 'Power stays fixed while exhaust speed increases.';
  assert.equal(openingSentence(`${first}\n\nThe next paragraph explains why.`), first);
  const unpunctuated = 'The initial observation has no terminal punctuation';
  assert.equal(openingSentence(`${unpunctuated}\n\nThe next paragraph is separate.`), unpunctuated);
});

test('preview is an exact source prefix and leaves the complete answer untouched', () => {
  const source = '“More speed” is not the same as more thrust. Keep power fixed to compare.\n\nThe full argument belongs in history.';
  const original = source;
  const preview = openingSentence(source);
  assert.equal(preview, '“More speed” is not the same as more thrust.');
  assert.ok(source.startsWith(preview));
  assert.equal(source, original);
  const unpunctuated = 'A long unpunctuated explanation must remain whole until the browser decides whether it fits';
  assert.equal(openingSentence(unpunctuated), unpunctuated);
});

test('a title abbreviation alone is not presented as an answer',()=>{
  assert.equal(openingSentence('Dr. Rao measured the grids. Here is the result.'),'');
});
