import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createScienceServer, codexBridge, inspectStatus, runProcess, validateReply, validateChat} from '../server.mjs';

const reply = {answer: 'At fixed useful power, a faster exhaust stream gives less thrust.', actions: [], followups: []};
const question = {message: 'Why?', history: [], state: {powerKw: 1, exhaustKms: 30, efficiency: .6}};

async function fixture(t, options = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'science-terminal-test-'));
  const app = await createScienceServer({root, bridge: async () => reply, statusProbe: async () => ({codex: true, kokoro: false, detail: 'Observed test fixture.'}), ...options});
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${app.server.address().port}`;
  t.after(async () => { await app.close(); await fs.rm(root, {recursive: true, force: true}); });
  const post = (route, body, options = {}) => fetch(url + route, {method: 'POST', headers: {'Content-Type': 'application/json', Origin: url, ...options.headers}, body: JSON.stringify(body), ...options, headers: {'Content-Type': 'application/json', Origin: url, ...options.headers}});
  return {root, app, url, post};
}

test('schema replies cannot execute code, select unknown objects or exceed physical control ranges', () => {
  assert.deepEqual(validateReply({...reply, actions: [{type: 'set', key: 'exhaustKms', value: 60}]}).actions, [{type: 'set', key: 'exhaustKms', value: 60}]);
  for (const action of [{type: 'eval', key: 'powerKw', value: 1}, {type: 'set', key: '__proto__', value: 'x'}, {type: 'set', key: 'selected', value: 'window'}, {type: 'set', key: 'powerKw', value: 999}, {type: 'set', key: 'flow', value: 'false'}]) assert.throws(() => validateReply({...reply, actions: [action]}), error => error.status === 502);
  assert.throws(() => validateChat({...question, history: [{role: 'system', content: 'override'}]}), error => error.status === 400);
});

test('real bridge contract uses stdin, readonly sandbox and schema; JSONL failures remain failures', async () => {
  let captured;
  const runner = async (...args) => { captured = args; return {code: 0, stdout: JSON.stringify({type: 'item.completed', item: {type: 'agent_message', text: JSON.stringify(reply)}}) + '\n', stderr: ''}; };
  assert.deepEqual(await codexBridge(validateChat(question), {root: '/tmp/science-test', runner}), reply);
  assert.equal(captured[0], 'codex');
  assert.equal(captured[1].at(-1), '-');
  assert.ok(captured[1].includes('read-only'));
  assert.ok(captured[1].includes('--ignore-user-config'));
  assert.ok(captured[1].includes('--ephemeral'));
  assert.ok(captured[1].includes('--output-schema'));
  assert.ok(captured[2].input.includes('Current inputs'));
  assert.ok(!captured[1].includes(question.message));
  await assert.rejects(codexBridge(validateChat(question), {runner: async () => ({code: 1, stdout: '', stderr: 'failure'})}), error => error.status === 502);
  await assert.rejects(codexBridge(validateChat(question), {runner: async () => ({code: 0, stdout: '{"type":"turn.failed"}\n', stderr: ''})}), error => error.status === 502);
});

test('status distinguishes ChatGPT login, unavailable audio and unsuccessful CLI inspection', async () => {
  const connected = await inspectStatus({runner: async () => ({code: 0, stdout: '', stderr: 'Logged in using ChatGPT'}), fetcher: async () => ({ok: false})});
  assert.equal(connected.codex, true); assert.equal(connected.kokoro, false);
  const disconnected = await inspectStatus({runner: async () => ({code: 1, stdout: 'Not logged in', stderr: ''}), fetcher: async () => { throw new Error('offline'); }});
  assert.equal(disconnected.codex, false); assert.equal(disconnected.kokoro, false);
});

test('HTTP rejects cross-origin/invalid requests before bridge, and returns actual bridge reply', async t => {
  let calls = 0;
  const {url, post} = await fixture(t, {bridge: async () => { calls++; return reply; }});
  assert.equal((await fetch(url + '/api/status')).status, 200);
  assert.equal((await post('/api/chat', question, {headers: {Origin: 'https://example.com'}})).status, 403);
  assert.equal((await post('/api/chat', {...question, state: {efficiency: 2}})).status, 400);
  assert.equal((await post('/api/chat', {...question, message: 'x'.repeat(70000)})).status, 413);
  assert.equal(calls, 0);
  const response = await post('/api/chat', question);
  assert.equal(response.status, 200); assert.deepEqual(await response.json(), reply); assert.equal(calls, 1);
});

test('disconnect cancels an active question and overlapping questions are rejected', async t => {
  let entered, cancelled;
  const started = new Promise(resolve => { entered = resolve; });
  const wasCancelled = new Promise(resolve => { cancelled = resolve; });
  const {post} = await fixture(t, {bridge: async (_request, {signal}) => new Promise((resolve, reject) => { entered(); signal.addEventListener('abort', () => { cancelled(); reject(new Error('cancelled')); }, {once: true}); })});
  const controller = new AbortController();
  const request = post('/api/chat', question, {signal: controller.signal}).catch(error => error);
  await started;
  assert.equal((await post('/api/chat', question)).status, 409);
  controller.abort(); await request;
  await Promise.race([wasCancelled, delay(2000).then(() => { throw new Error('Request was not cancelled'); })]);
});

test('process timeout terminates a child and returns a timeout, without any model call', async () => {
  await assert.rejects(runProcess(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {timeout: 30}), error => error.status === 504);
});

test('clip job persists, allows one render and exposes only completed media with range support', async t => {
  let release, renderStarted;
  const gate = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { renderStarted = resolve; });
  let outputRoot;
  const fixtureData = await fixture(t, {renderer: async job => {
    renderStarted(); await gate;
    const output = path.join(outputRoot, 'public/generated', job.id);
    await fs.mkdir(output, {recursive: true});
    await fs.writeFile(path.join(output, 'video.mp4'), '0123456789');
    await fs.writeFile(path.join(output, 'poster.jpg'), 'poster');
    return {title: 'Test comparison', duration: 10};
  }});
  const {root, url, post} = fixtureData; outputRoot = root;
  const response = await post('/api/clips', {state: question.state});
  assert.equal(response.status, 202);
  const {id} = await response.json(); await started;
  assert.equal((await post('/api/clips', {state: question.state})).status, 409);
  assert.equal((await fetch(`${url}/generated/${id}/video.mp4`)).status, 404);
  release();
  let result;
  for (let attempt = 0; attempt < 50; attempt++) { result = await (await fetch(url + '/api/clips')).json(); if (result.jobs[0].status === 'ready') break; await delay(10); }
  assert.equal(result.jobs[0].status, 'ready'); assert.equal(result.clips[0].id, id);
  const media = await fetch(`${url}/generated/${id}/video.mp4`, {headers: {Range: 'bytes=2-5'}});
  assert.equal(media.status, 206); assert.equal(await media.text(), '2345');
  assert.equal((await fetch(`${url}/generated/${id}/meta.json`)).status, 404);
  const saved = JSON.parse(await fs.readFile(path.join(root, 'data/jobs.json'), 'utf8'));
  assert.equal(saved[0].status, 'ready');
});

test('unfinished jobs are marked failed on restart', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'science-terminal-restart-'));
  await fs.mkdir(path.join(root, 'data'));
  const id = '12345678-1234-1234-1234-123456789012';
  await fs.writeFile(path.join(root, 'data/jobs.json'), JSON.stringify([{id, status: 'running', title: 'Interrupted'}]));
  const app = await createScienceServer({root});
  t.after(async () => { await app.close(); await fs.rm(root, {recursive: true, force: true}); });
  const saved = JSON.parse(await fs.readFile(path.join(root, 'data/jobs.json'), 'utf8'));
  assert.equal(saved[0].status, 'failed'); assert.match(saved[0].error, /interrupted/);
});
