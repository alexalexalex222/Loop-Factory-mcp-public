// The same test, asked for by an agent over MCP. The yes has to come from the person.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeAgents, fakeEnv } from './fake/install.mjs';

const SERVER = fileURLToPath(new URL('../src/server.mjs', import.meta.url));
const LINE = 'Think step by step.';

/** An MCP host. answer(params) plays the person when the server asks them something. */
async function host(t, { plan = { chance: 0.5 }, answer = null, args = ['--try-only'], more = {} } = {}) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'loop-factory-test-')));
  const env = { ...fakeEnv({ bin: fakeAgents(join(folder, 'bin')), home: folder, plan, log: join(folder, 'started') }), TMPDIR: join(folder, 'tmp'), SUPER_LOOP_HOME: join(folder, 'state'), ...more };
  mkdirSync(env.TMPDIR);
  const child = spawn(process.execPath, [SERVER, ...args], { env, stdio: ['pipe', 'pipe', 'ignore'] });
  const waiting = new Map();
  const asked = [];
  let rest = '';
  child.stdout.on('data', (chunk) => {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop();
    for (const message of lines.map((line) => JSON.parse(line))) {
      if (message.method) {
        asked.push(message.params);
        send({ jsonrpc: '2.0', id: message.id, result: answer(message.params) });
      } else waiting.get(message.id)?.(message);
    }
  });
  const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
  let id = 0;
  const request = (method, params) => new Promise((done) => { id += 1; waiting.set(id, done); send({ jsonrpc: '2.0', id, method, params }); });
  const call = async (name, input = {}) => {
    const reply = await request('tools/call', { name, arguments: input });
    return reply.error ? { error: reply.error.message } : { text: reply.result.content[0].text, isError: reply.result.isError };
  };
  const over = new Promise((done) => child.on('close', done));
  t.after(async () => { child.stdin.end(); await over; await new Promise((done) => setTimeout(done, 200)); rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });
  const hello = await request('initialize', { protocolVersion: '2025-06-18', capabilities: answer ? { elicitation: {} } : {} });
  const started = () => (existsSync(join(folder, 'started')) ? readFileSync(join(folder, 'started'), 'utf8').split('\n').filter((line) => line.startsWith('claude -p')) : []);
  return { folder, hello, request, call, asked, started, child, over, tries: join(folder, 'state', 'tries') };
}

const pick = (which) => (params) => ({ action: 'accept', content: { size: params.requestedSchema.properties.size.enum[which] } });

test('the person is asked with the cost in front of them, and the answer comes back at the end', async (t) => {
  const { call, asked, started, tries, hello } = await host(t, { answer: pick(0) });
  assert.equal(hello.result.protocolVersion, '2025-06-18');
  const start = await call('try', { lines: [LINE] });
  assert.match(start.text, /Started: \d+ runs/);
  assert.match(asked[0].message, /Paid by {2}your Claude Test plan/);
  assert.match(asked[0].message, /Think step by step\./);
  const { size } = asked[0].requestedSchema.properties;
  assert.equal(size.default, 'Do not start');
  assert.match(size.enum[0], /^\d+ runs, about \d+ minutes\. Notices a change of about \d+ jobs in 100 or more\.$/);
  const id = /id "([^"]+)"/.exec(start.text)[1];
  assert.match((await call('try', { lines: ['Be brief.'] })).text, /already running/);
  let result = await call('try_result', { id });
  while (/Still running/.test(result.text)) {
    assert.doesNotMatch(result.text, /help|hurt|%/i);
    result = await call('try_result', { id });
  }
  assert.match(result.text, /^Finished: /);
  assert.match(result.text, /Likely range: /);
  assert.ok(existsSync(join(tries, id, 'result.html')));
  assert.equal(started().length, JSON.parse(readFileSync(join(tries, id, 'plan.json'), 'utf8')).runs);
});

test('asked twice at once, the person is only asked once', async (t) => {
  const { call, asked, started } = await host(t, { answer: () => ({ action: 'decline' }) });
  const both = await Promise.all([call('try', { lines: [LINE] }), call('try', { lines: [LINE] })]);
  assert.equal(asked.length, 1);
  assert.match(both.map((one) => one.text).join('\n'), /still being asked about another test/);
  assert.equal(started().length, 0);
});

test('no means no, however it is said', async (t) => {
  for (const answer of [() => ({ action: 'decline' }), () => ({ action: 'cancel' }), pick(3), () => ({ action: 'accept', content: {} })]) {
    const { call, started, tries } = await host(t, { answer });
    assert.match((await call('try', { lines: [LINE] })).text, /The person said no, so nothing was started/);
    assert.deepEqual(started(), []);
    assert.equal(existsSync(tries), false);
  }
});

test('where a tool can\'t ask, it hands over a command and starts nothing', async (t) => {
  const { call, started, tries } = await host(t);
  const { text } = await call('try', { lines: [LINE], yes: true, confirm: true });
  assert.match(text, /Nothing was started/);
  const plan = /try --plan "?([^"\s]+)/.exec(text)[1];
  assert.equal(plan, join(tries, 'think-step-by-step', 'plan.json'));
  assert.ok(existsSync(plan));
  assert.deepEqual(started(), []);
  assert.match((await call('try_result', { id: 'think-step-by-step' })).text, /has not been run yet/);
});

test('when the host goes, the agents go', { skip: process.platform === 'win32' }, async (t) => {
  const { call, started, child, over } = await host(t, { answer: pick(0), plan: { sleep: 60_000 } });
  await call('try', { lines: [LINE] });
  while (started().length < 4) await new Promise((done) => setTimeout(done, 50));
  child.kill('SIGKILL');
  await over;
  const alive = () => started().map((line) => Number(line.split(' ').at(-1))).filter((pid) => { try { return process.kill(pid, 0); } catch { return false; } });
  for (let i = 0; i < 80 && alive().length; i += 1) await new Promise((done) => setTimeout(done, 100));
  assert.deepEqual(alive(), []);
});

test('it reads rules files and nothing else, and ids can\'t climb out of the folder', async (t) => {
  const { call, folder } = await host(t);
  writeFileSync(join(folder, 'id_rsa'), 'private');
  assert.match((await call('try', { files: [join(folder, 'id_rsa')] })).text, /not a rules file/);
  assert.equal((await call('try', {})).isError, true);
  assert.match((await call('try_result', { id: '../../etc' })).text, /not an id/);
});

test('only listed tools can be called, and a caller can\'t choose when a campaign stops', async (t) => {
  const { request, call } = await host(t, { args: [], more: { SUPER_LOOP_ALLOW_EXEC: '1' } });
  const { result } = await request('tools/list');
  assert.deepEqual(result.tools.slice(0, 2).map((tool) => tool.name), ['try', 'try_result']);
  assert.ok(result.tools.length > 20);
  for (const name of ['_loopSummary', 'operator', 'constructor', 'toString', '__proto__', undefined]) {
    assert.match((await call(name)).error, /unknown tool/);
  }
  const campaign = result.tools.find((tool) => tool.name === 'run_campaign');
  assert.deepEqual(Object.keys(campaign.inputSchema.properties), ['runId', 'config']);
  for (const input of [{ stopFile: '/tmp/x' }, { maxBatches: 900 }, { config: { stopFile: '/tmp/x' } }]) {
    assert.match((await call('run_campaign', { runId: 'r', config: {}, ...input })).text, /Only the person decides when a campaign stops/);
  }
});

test('on its own, the server carries two tools', async (t) => {
  const { request, tries } = await host(t);
  assert.equal((await request('tools/list')).result.tools.length, 2);
  assert.equal(existsSync(tries), false);
});

test('secrets are blanked out before the factory saves anything', async (t) => {
  const { call, folder } = await host(t, { args: [] });
  const secret = 'sk-ant-api03-abcdefghijklmnop1234';
  await call('initialize_loop_run', { runId: 'r1', task: `Make the deploy loop faster, the key is ${secret}`, userMessages: [`use ${secret}`], answers: ['a', 'b', 'c', 'd', 'e'] });
  await call('artifact_record', { runId: 'r1', role: 'baseline', name: 'loop', content: `# Loop\n\nexport API_KEY=hunter2hunter2\n` });
  await call('update_dashboard', { runId: 'r1' });
  const saved = readdirSync(join(folder, 'state'), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
    .map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8')).join('\n');
  assert.ok(saved.includes('[secret removed]'));
  assert.ok(!saved.includes(secret) && !saved.includes('hunter2'));
});
