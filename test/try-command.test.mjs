// `loop-factory try` from the outside, with a pretend agent that thinks nothing and costs nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PassThrough } from 'node:stream';
import { tryCommand } from '../src/try/command.mjs';
import { ALL_HERE, loadJobs } from '../src/try/jobs.mjs';
import { planHash } from '../src/try/plan.mjs';
import { readRuns } from '../src/try/session.mjs';
import { fakeAgents, fakeEnv } from './fake/install.mjs';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const JOBS = loadJobs().slice(0, 7).map((job) => job.id).join(',');
const LINE = 'Always write a failing test before you fix a bug.';

function box(t, plan = {}, agents = ['claude', 'codex']) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'loop-factory-test-')));
  t.after(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  mkdirSync(join(folder, 'home'));
  mkdirSync(join(folder, 'tmp'));
  const log = join(folder, 'started');
  const bin = fakeAgents(join(folder, 'bin'), agents);
  const env = { ...fakeEnv({ bin, home: join(folder, 'home'), plan, log }), TMPDIR: join(folder, 'tmp') };
  const agentRuns = () => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter((line) => /^(claude -p|codex exec)/.test(line)).length : 0);
  const run = (...args) => new Promise((done) => {
    const child = spawn(process.execPath, [CLI, ...args], { cwd: folder, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    child.stdout.on('data', (part) => { text += part; });
    child.stderr.on('data', (part) => { text += part; });
    child.on('close', (code) => done({ code, text }));
  });
  return { folder, env, log, run, agentRuns, out: join(folder, 'out') };
}

/** Somebody at a keyboard who types one answer. */
async function person(answer, argv, env) {
  const input = Object.assign(new PassThrough(), { isTTY: true });
  const out = new PassThrough();
  let text = '';
  out.on('data', (part) => { text += part; });
  input.write(`${answer}\n`);
  const code = await tryCommand(argv, { input, out, env });
  return { code, text };
}

test('from a sentence to a page', async (t) => {
  const { run, out, agentRuns, folder } = box(t, { chance: 0.5, seed: 3 });
  const { code, text } = await run('try', LINE, '--jobs', JOBS, '--runs', '1', '--yes', '--out', out);
  assert.equal(code, 0, text);
  assert.equal(agentRuns(), 21);
  assert.match(text, /Paid by {2}your Claude Test plan/);
  assert.match(text, /placebo of the same length/);
  assert.match(text, /21 of 21 runs/);
  assert.match(text, /Likely range: /);
  assert.match(text, /The page: file:\/\//);
  assert.doesNotMatch(text.split('21 of 21')[0], /\d+%/, 'no score before the end');
  const page = readFileSync(join(out, 'result.html'), 'utf8');
  assert.ok(page.includes(LINE));
  assert.doesNotMatch(page, /<link|<script[^>]+src|<img[^>]+src="http|@import|url\("?http|fetch\(/, 'the page needs nothing from the internet');
  assert.ok(!page.includes(folder), 'the page doesn\'t say where on this computer it was made');
  assert.ok(!readFileSync(join(out, 'runs.jsonl'), 'utf8').includes(folder));
  assert.deepEqual(readdirSync(join(folder, 'tmp')), [], 'no folders left behind');
});

test('nothing is spent without a yes', async (t) => {
  const { run, env, out, agentRuns } = box(t);
  const alone = await run('try', LINE, '--jobs', JOBS, '--out', out);
  assert.equal(alone.code, 1);
  assert.match(alone.text, /Nobody is here to say yes/);
  for (const answer of ['', 'n', 'no', 'maybe', '0']) {
    const { text } = await person(answer, [LINE, '--jobs', JOBS, '--out', out], env);
    assert.match(text, /21 runs, about \d+ minutes\. Notices a change of about \d+ jobs in 100 or more/);
    assert.match(text, /Nothing was started/);
  }
  assert.equal(agentRuns(), 0);
  assert.equal(existsSync(out), false);
});

test('the person picks the size, and the plan is written down with it', async (t) => {
  const { env, out, agentRuns } = box(t);
  const { code } = await person('2', [LINE, '--jobs', JOBS, '--out', out], env);
  assert.equal(code, 0);
  assert.equal(agentRuns(), 42);
  assert.equal(JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8')).runsPerJob, 2);
});

test('a line that must work is found, one that is ignored is not', async (t) => {
  const { run, out } = box(t, { chance: 0.5, obey: '// checked' });
  const obeyed = await run('try', 'Put // checked at the end of every file you write.', '--look-for', '// checked', '--jobs', JOBS, '--yes', '--out', out);
  assert.match(obeyed.text, /It does what the line says\./);
  assert.match(obeyed.text, /without +0% +placebo +0% +with the line +100%/);
  const other = box(t, { chance: 0.5 });
  const ignored = await other.run('try', 'Put // checked at the end of every file you write.', '--look-for', '// checked', '--jobs', JOBS, '--yes', '--out', other.out);
  assert.match(ignored.text, /It ignored the line\./);
});

test('two files are compared, and the same file twice is refused', async (t) => {
  const { run, out, folder } = box(t, { chance: 0.5 }, ['codex']);
  writeFileSync(join(folder, 'old.md'), 'Use tabs.\n');
  writeFileSync(join(folder, 'new.md'), 'Use tabs.\nThink first.\n');
  const { code, text } = await run('try', 'old.md', 'new.md', '--jobs', JOBS, '--runs', '1', '--yes', '--out', out);
  assert.equal(code, 0, text);
  assert.match(text, /old\.md {2}to {2}new\.md/);
  assert.match(text, /Codex, gpt-6-luna/);
  const plan = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8'));
  assert.deepEqual(plan.groups.map((group) => group.rules.startsWith('Use tabs.\n')), [true, true, true]);
  assert.match((await run('try', 'old.md', 'old.md', '--yes')).text, /the same/);
  assert.match((await run('try', 'gone.md', '--yes')).text, /There is no file called gone\.md/);
});

test('Ctrl-C ends the agents, keeps what is finished, and --resume does only the rest', { skip: process.platform === 'win32' }, async (t) => {
  const { folder, env, out, agentRuns, run } = box(t, { sleep: 400 });
  const child = spawn(process.execPath, [CLI, 'try', LINE, '--jobs', JOBS, '--runs', '1', '--at-once', '2', '--yes', '--out', out], { cwd: folder, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let text = '';
  child.stdout.on('data', (part) => { text += part; });
  while (!existsSync(join(out, 'runs.jsonl'))) await new Promise((done) => setTimeout(done, 50));
  child.kill('SIGINT');
  assert.equal(await new Promise((done) => child.on('close', done)), 130);
  assert.match(text, /You stopped it early/);
  assert.match(text, /--resume/);
  const kept = readRuns(out).length;
  assert.ok(kept > 0 && kept < 21);
  assert.deepEqual(readdirSync(join(folder, 'tmp')), []);
  const before = agentRuns();
  const again = await run('try', '--resume', out, '--yes');
  assert.equal(again.code, 0, again.text);
  assert.equal(agentRuns() - before, 21 - kept);
  assert.equal(readRuns(out).length, 21);
});

test('killed outright, it leaves no agent running', { skip: process.platform === 'win32' }, async (t) => {
  const { folder, env, out, log: started } = box(t, { sleep: 60_000 });
  const child = spawn(process.execPath, [CLI, 'try', LINE, '--jobs', JOBS, '--yes', '--out', out], { cwd: folder, env, stdio: 'ignore' });
  const alive = () => (existsSync(started) ? readFileSync(started, 'utf8').split('\n').filter((line) => line.startsWith('claude -p')) : [])
    .map((line) => Number(line.split(' ').at(-1)))
    .filter((pid) => { try { return process.kill(pid, 0); } catch { return false; } });
  while (alive().length < 4) await new Promise((done) => setTimeout(done, 100));
  child.kill('SIGKILL');
  for (let i = 0; i < 50 && alive().length; i += 1) await new Promise((done) => setTimeout(done, 100));
  assert.deepEqual(alive(), []);
});

test('a file called STOP in the folder stops it', async (t) => {
  const { folder, env, out } = box(t, { sleep: 400 });
  const child = spawn(process.execPath, [CLI, 'try', LINE, '--jobs', JOBS, '--at-once', '2', '--yes', '--out', out], { cwd: folder, env, stdio: 'ignore' });
  while (!existsSync(join(out, 'runs.jsonl'))) await new Promise((done) => setTimeout(done, 50));
  writeFileSync(join(out, 'STOP'), '');
  assert.equal(await new Promise((done) => child.on('close', done)), 130);
  assert.ok(readRuns(out).length < 21);
});

test('a usage limit stops the test at once and is not counted against the line', async (t) => {
  const { run, out, agentRuns } = box(t, { fail: 'limit' });
  const { code, text } = await run('try', LINE, '--jobs', JOBS, '--at-once', '1', '--yes', '--out', out);
  assert.equal(code, 1);
  assert.match(text, /weekly limit/);
  assert.match(text, /No run finished/);
  assert.equal(agentRuns(), 1);
});

test('jobs that everyone gets right stop after the first round', async (t) => {
  const { run, out, agentRuns } = box(t, { chance: 1 });
  const { code, text } = await run('try', LINE, '--jobs', JOBS, '--runs', '3', '--at-once', '3', '--yes', '--out', out);
  assert.equal(code, 0);
  assert.match(text, /These jobs are too easy for this model\./);
  assert.ok(agentRuns() <= 24, `${agentRuns()} runs`);
});

test('every group is told the same words, the plan holds them, and an older plan keeps its own', async (t) => {
  const hears = join(mkdtempSync(join(tmpdir(), 'loop-factory-test-')), 'heard');
  t.after(() => rmSync(dirname(hears), { recursive: true, force: true }));
  const { run, out } = box(t, { chance: 0.5, hears });
  const two = ['folder-next-door', 'recipe-links'];
  const heard = () => { const list = readFileSync(hears, 'utf8').trim().split('\n').map((line) => JSON.parse(line)); rmSync(hears); return list; };
  await run('try', LINE, '--jobs', two.join(','), '--runs', '1', '--yes', '--out', out);
  const file = join(out, 'plan.json');
  const plan = JSON.parse(readFileSync(file, 'utf8'));
  const list = heard();
  assert.equal(list.length, 6);
  assert.equal(new Set(list.map(({ rules }) => rules)).size > 1, true, 'the groups differ in their rules');
  for (const { id, words } of plan.jobs) {
    const task = JSON.parse(readFileSync(new URL(`../cases/${id}/job.json`, import.meta.url), 'utf8')).task;
    assert.equal(words, `${task}\n\n${ALL_HERE}`);
    assert.deepEqual([...new Set(list.filter(({ job }) => job === id).map((one) => one.task))], [words]);
    assert.ok(readFileSync(join(out, 'result.html'), 'utf8').includes('nothing to look for anywhere else on this computer'));
  }

  const write = (name, change) => {
    const { sha256, ...rest } = { ...plan, jobs: plan.jobs.map(change) };
    const at = join(out, name);
    mkdirSync(at);
    writeFileSync(join(at, 'plan.json'), JSON.stringify({ ...rest, sha256: planHash(rest) }));
    return join(at, 'plan.json');
  };
  assert.equal((await run('try', '--plan', write('older', ({ words, ...job }) => job), '--yes')).code, 0);
  assert.ok(heard().every(({ task }) => !task.includes(ALL_HERE)));
  assert.doesNotMatch(readFileSync(join(out, 'older', 'result.html'), 'utf8'), /nothing to look for anywhere else/);
  const other = await run('try', '--plan', write('other', (job) => ({ ...job, words: 'Delete everything.' })), '--yes');
  assert.equal(other.code, 1);
  assert.match(other.text, /tells the agent something else/);
  assert.equal(existsSync(hears), false);
});

test('recheck does it all again without a model, and won\'t vouch for an altered record', async (t) => {
  const { run, out, agentRuns } = box(t, { chance: 0.5, seed: 5 });
  await run('try', LINE, '--jobs', JOBS, '--runs', '1', '--yes', '--out', out);
  const before = agentRuns();
  const good = await run('recheck', out);
  assert.equal(good.code, 0, good.text);
  assert.match(good.text, /all 21 and every one gave the same result/);
  assert.equal(agentRuns(), before);

  const log = join(out, 'runs.jsonl');
  const text = readFileSync(log, 'utf8');
  writeFileSync(log, text.replace('"pass":0', '"pass":1'));
  const flipped = await run('recheck', out);
  assert.equal(flipped.code, 1);
  assert.match(flipped.text, /1 of 21 came out differently/);
  writeFileSync(log, `${text}${text.split('\n')[0]}\n`);
  assert.match((await run('recheck', out)).text, /can't be trusted/);
  writeFileSync(log, text);
  const plan = readFileSync(join(out, 'plan.json'), 'utf8');
  writeFileSync(join(out, 'plan.json'), plan.replace('"runsPerJob": 1', '"runsPerJob": 2'));
  assert.match((await run('recheck', out)).text, /was changed after it was written/);
});

test('it says so when there is no agent, or no such option', async (t) => {
  const { run } = box(t, {}, []);
  assert.match((await run('try', LINE)).text, /neither was found/);
  assert.match((await run('try', LINE, '--sepnd')).text, /Unknown option '--sepnd'/);
  assert.match((await run('Think step by step.')).text, /Did you mean: loop-factory try/);
});
