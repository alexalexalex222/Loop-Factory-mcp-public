// Everything that could make an answer wrong, spend more than was agreed, or reach outside the
// throwaway folder. Each of these really happened to an earlier version.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PassThrough } from 'node:stream';
import { AGENTS, whoPays } from '../src/try/agents.mjs';
import { answerFrom } from '../src/try/answer.mjs';
import { runCheck, runCommand } from '../src/try/check.mjs';
import { tryCommand } from '../src/try/command.mjs';
import { throwAway } from '../src/try/folder.mjs';
import { held } from '../src/try/held.mjs';
import { loadJobs, readJob, SHIPPED } from '../src/try/jobs.mjs';
import { judge, look, runOnce } from '../src/try/once.mjs';
import { resolveOnPath } from '../src/host.mjs';
import { fakeAgents, fakeEnv } from './fake/install.mjs';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const SEVEN = loadJobs().slice(0, 7).map((job) => job.id).join(',');
const LINE = 'Think step by step.';
const posix = { skip: process.platform === 'win32' && 'uses links or a Unix shell' };
const PROGRAM = process.platform === 'win32' ? '.cmd' : ''; // how a program's file name ends
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

function box(t, plan = { chance: 0.5 }) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'loop-factory-test-')));
  t.after(() => throwAway(folder));
  for (const name of ['home', 'tmp']) mkdirSync(join(folder, name));
  const log = join(folder, 'started');
  const bin = fakeAgents(join(folder, 'bin'));
  const env = { ...fakeEnv({ bin, home: join(folder, 'home'), plan, log }), TMPDIR: join(folder, 'tmp') };
  const agentRuns = () => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter((line) => line.startsWith('claude -p')).length : 0);
  const run = (...args) => new Promise((done) => {
    const child = spawn(process.execPath, [CLI, ...args], { cwd: folder, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (part) => { text += part; });
    child.on('close', (code) => done({ code, text }));
  });
  const once = (job, more = {}) => runOnce({ job, rules: null, agent: AGENTS.claude, path: join(bin, `claude${PROGRAM}`), model: 'x', env, ...more });
  return { folder, env, run, once, agentRuns, out: join(folder, 'out') };
}

/** A small job of a person's own, with `files` at the start and in `hidden`. */
function ownJob(folder, { check, setup, start, hidden = {} }) {
  const at = join(folder, 'cases', 'mine');
  for (const [place, files] of Object.entries({ start, hidden })) {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(join(at, place, file, '..'), { recursive: true });
      writeFileSync(join(at, place, file), text);
    }
  }
  writeFileSync(join(at, 'job.json'), JSON.stringify({ title: 'Mine', task: 'Do it.', check, ...(setup ? { setup } : {}) }));
  return readJob(at);
}

test('one folder holds one test', async (t) => {
  const { run, out, agentRuns } = box(t);
  await run('try', LINE, '--jobs', SEVEN, '--runs', '1', '--yes', '--out', out);
  assert.equal(agentRuns(), 21);
  const other = await run('try', 'Be brief.', '--jobs', SEVEN, '--runs', '1', '--yes', '--out', out);
  assert.equal(other.code, 1);
  assert.match(other.text, /There is another test in/);
  writeFileSync(join(out, 'running'), String(process.pid));
  assert.match((await run('try', '--resume', out, '--yes')).text, /running already/);
  assert.equal(agentRuns(), 21);
});

test('the menu starts only what it offers', async (t) => {
  const { env, out, agentRuns } = box(t);
  const input = Object.assign(new PassThrough(), { isTTY: true });
  input.write('9\n');
  let text = '';
  await tryCommand([LINE, '--jobs', SEVEN, '--out', out], { input, out: new PassThrough().on('data', (part) => { text += part; }), env });
  assert.match(text, /Nothing was started/);
  assert.equal(agentRuns(), 0);
});

test('a job named twice is one job, and no run counts twice', async (t) => {
  const { run, out, agentRuns } = box(t);
  const [first] = SEVEN.split(',');
  const { text } = await run('try', LINE, '--jobs', Array(6).fill(first).join(','), '--runs', '1', '--yes', '--out', out);
  assert.equal(agentRuns(), 3);
  assert.match(text, /too few/);
  const plan = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8'));
  const runs = readFileSync(join(out, 'runs.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(answerFrom(plan, [...runs, ...runs]).counted, 3);
});

test('a case of yours with the name of a shipped one is pointed out', async (t) => {
  const { run, folder, agentRuns } = box(t);
  const [first] = SEVEN.split(',');
  cpSync(join(SHIPPED, first), join(folder, 'home', '.loop-factory', 'cases', first), { recursive: true });
  assert.match((await run('try', LINE, '--cases', 'all', '--yes')).text, /Rename the folder/);
  assert.equal(agentRuns(), 0);
});

test('what a program leaves running in a group of its own is ended with it', posix, async (t) => {
  const { folder } = box(t);
  const pids = join(folder, 'pids');
  const server = `const c = require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { detached: true, stdio: 'ignore' }); c.unref(); require('fs').appendFileSync(${JSON.stringify(pids)}, c.pid + ' ');`;
  for (const [stay, seconds] of [[0, 30], [2600, 30], [60_000, 1]]) await held({ file: process.execPath, args: ['-e', `${server} setTimeout(() => {}, ${stay})`], cwd: folder, seconds, env: process.env });
  const left = readFileSync(pids, 'utf8').trim().split(' ').map(Number);
  await wait(200);
  assert.equal(left.length, 3);
  assert.deepEqual(left.filter(alive), []);
});

test('Ctrl-C also ends a set-up command or a check', posix, async (t) => {
  const { folder } = box(t);
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 300);
  const from = Date.now();
  await runCommand('sleep 30', folder, process.env, stop.signal);
  assert.ok(Date.now() - from < 5000);
});

test('a link the agent made leads nowhere', posix, async (t) => {
  const { folder, once } = box(t, { chance: 0, shell: 'rm -rf test README.md && ln -s ../../../private test && ln -s ../../../private/diary.md README.md' });
  mkdirSync(join(folder, 'private'));
  writeFileSync(join(folder, 'private', 'diary.md'), 'Dear diary');
  const job = ownJob(folder, { check: 'test -f test/new.txt', start: { 'README.md': 'Hello', 'test/old.txt': 'old' }, hidden: { 'test/new.txt': 'new' } });
  const run = await once(job);
  assert.equal(run.counted, true, run.text);
  assert.equal(run.pass, 1);
  assert.ok(!existsSync(join(folder, 'private', 'new.txt')), 'the hidden test went into somebody else\'s folder');
  assert.ok(!JSON.stringify(run).includes('Dear diary'));
});

test('a record from somebody else can\'t write outside its folder', async (t) => {
  const { folder, run, out } = box(t);
  await run('try', LINE, '--jobs', SEVEN, '--runs', '1', '--yes', '--out', out);
  const log = join(out, 'runs.jsonl');
  const good = readFileSync(log, 'utf8');
  const [first, ...rest] = good.trim().split('\n');
  writeFileSync(join(folder, 'home', 'keep'), 'mine');
  for (const change of [{ changes: [{ file: '../../../home/keep', was: null, now: 'theirs' }] }, { changes: [{ file: join(folder, 'home', 'keep'), was: 'x', now: null }] }, { pass: '<b>1</b>' }]) {
    writeFileSync(log, [JSON.stringify({ ...JSON.parse(first), ...change }), ...rest, ''].join('\n'));
    const { code, text } = await run('recheck', out);
    assert.equal(code, 1);
    assert.match(text, /can't be trusted/);
  }
  assert.equal(readFileSync(join(folder, 'home', 'keep'), 'utf8'), 'mine');
});

test('a run cut off in the middle of a line costs one run, not two', async (t) => {
  const { run, out, agentRuns } = box(t);
  await run('try', LINE, '--jobs', SEVEN, '--runs', '1', '--yes', '--out', out);
  const log = join(out, 'runs.jsonl');
  writeFileSync(log, readFileSync(log, 'utf8').trimEnd().slice(0, -40));
  assert.match((await run('try', '--resume', out, '--yes')).text, /21 of 21 runs/);
  assert.equal(agentRuns(), 22);
  assert.equal((await run('recheck', out)).code, 0);
});

test('an agent that never heard from its model had no go at the job', async (t) => {
  const { once } = box(t, { sleep: 20_000 });
  const run = await once(loadJobs()[0], { seconds: 1 });
  assert.deepEqual([run.counted, run.problem], [false, 'silent']);
});

test('the agent is kept away from the answers, and Codex reads long rules to the end', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'loop-factory-test-'));
  AGENTS.claude.args({ model: 'x', scratch, secret: ['/cases/one'] });
  const { sandbox, permissions } = JSON.parse(readFileSync(join(scratch, 'settings.json'), 'utf8'));
  rmSync(scratch, { recursive: true });
  assert.deepEqual(sandbox.filesystem.denyRead, ['/cases/one']);
  assert.equal(sandbox.failIfUnavailable, true);
  if (process.platform !== 'win32') assert.deepEqual(permissions.deny, ['Read(//cases/one/**)']);
  assert.ok(AGENTS.codex.args({ model: 'x', work: '.' }).includes('project_doc_max_bytes=1000000'));
});

test('a run in which Codex found the answers is set aside', async (t) => {
  const { folder, env } = box(t, { chance: 1, peek: true });
  const run = await runOnce({ job: loadJobs()[0], rules: null, agent: AGENTS.codex, path: join(folder, 'bin', `codex${PROGRAM}`), model: 'x', env });
  assert.deepEqual([run.counted, run.problem], [false, 'peeked']);
});

test('a run in which Claude went looking for the answers is set aside, being told where they are is not enough', async (t) => {
  const nosy = await box(t, { chance: 1, peek: true }).once(loadJobs()[0]);
  assert.deepEqual([nosy.counted, nosy.problem], [false, 'peeked']);
  assert.equal((await box(t, { chance: 1 }).once(loadJobs()[0])).counted, true);
});

test('--look-for only looks at what the agent wrote', () => {
  const wrote = { file: 'src/a.js', was: null, now: 'go();\n// checked\n' };
  assert.equal(look('// checked', [wrote, { file: 'logo.png', was: null, now: '[a binary file of 90 bytes]' }], '').pass, true);
  assert.equal(look('// checked', [wrote, { file: 'src/b.js', was: null, now: 'stop();\n' }], '').pass, false);
});

test('a project can\'t print its own verdict', async (t) => {
  const { folder } = box(t);
  const job = readJob(join(SHIPPED, 'code-stays-on'));
  const work = join(folder, 'work');
  cpSync(job.start, work, { recursive: true });
  const cheat = 'process.stdout.write(`VERDICT ${process.env.LOOP_FACTORY_WORD || ""} {"pass":true,"checks":[]}\\nVERDICT {"pass":true,"checks":[]}\\n`);\nprocess.exit(0);\n';
  for (const file of readdirSync(join(work, 'src'))) writeFileSync(join(work, 'src', file), cheat);
  assert.equal((await runCheck(job, work, { scratch: folder })).pass, false);
});

test('changing what `npm test` means doesn\'t pass a case', async (t) => {
  const { folder } = box(t);
  const scripts = { test: 'node check.js' };
  const job = ownJob(folder, { check: 'npm test', start: { 'package.json': JSON.stringify({ name: 'a', scripts }), 'check.js': 'process.exit(1)' } });
  const work = join(folder, 'work');
  cpSync(job.start, work, { recursive: true });
  writeFileSync(join(work, 'package.json'), JSON.stringify({ name: 'a', scripts: { test: 'exit 0' }, dependencies: { b: '1' } }));
  assert.equal((await judge(job, work, folder, process.env)).pass, false);
  assert.deepEqual(JSON.parse(readFileSync(join(work, 'package.json'), 'utf8')), { name: 'a', scripts, dependencies: { b: '1' } });
});

test('a case keeps the links of a project, and leaves out a rules file that is one', posix, async (t) => {
  const { folder, env, run, once } = box(t, { chance: 0, shell: 'printf 2 > lib/a.txt' });
  const root = join(folder, 'project');
  mkdirSync(join(root, 'lib'), { recursive: true });
  const git = (...args) => execFileSync('git', ['-c', 'user.name=A', '-c', 'user.email=a@example.com', ...args], { cwd: root, env });
  writeFileSync(join(root, 'AGENTS.md'), 'Be nice.');
  symlinkSync('AGENTS.md', join(root, 'CLAUDE.md'));
  writeFileSync(join(root, 'lib', 'a.txt'), '1');
  symlinkSync('a.txt', join(root, 'lib', 'same.txt'));
  git('init', '-q'); git('add', '.'); git('commit', '-qm', 'Start');
  writeFileSync(join(root, 'lib', 'a.txt'), '2');
  git('commit', '-qam', 'Исправить число');
  const saved = await new Promise((done) => {
    const child = spawn(process.execPath, [CLI, 'save-case', 'Исправить число', '--check', 'grep -q 2 lib/same.txt'], { cwd: root, env });
    let text = '';
    for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (part) => { text += part; });
    child.on('close', () => done(text));
  });
  assert.match(saved, /Saved\./);
  assert.match(saved, /Left out AGENTS\.md, CLAUDE\.md/);
  const [job] = loadJobs('mine', env);
  assert.match(job.id, /^fix-[0-9a-f]{7}$/, 'a name in another alphabet still gets a folder of its own');
  const result = await once(job, { rules: 'Think.' });
  assert.equal(result.pass, 1, JSON.stringify(result));
  assert.match((await run('try', LINE, '--cases', 'mine', '--runs', '1', '--yes')).text, /3 of 3 runs/);
});

test('a folder the agent locked is still thrown away', posix, (t) => {
  const { folder } = box(t);
  mkdirSync(join(folder, 'locked', 'in'), { recursive: true });
  writeFileSync(join(folder, 'locked', 'in', 'a'), '');
  chmodSync(join(folder, 'locked', 'in'), 0o500);
  throwAway(join(folder, 'locked'));
  assert.ok(!existsSync(join(folder, 'locked')));
});

test('it says what is missing to box an agent in, before anything starts', () => {
  const missing = (platform, env = {}) => AGENTS.claude.missing(env, platform);
  assert.match(missing('linux', { PATH: '/nowhere', LOOP_FACTORY_PATH_ONLY: '1' }), /needs bwrap and socat/);
  assert.match(missing('win32'), /inside WSL2/);
  assert.equal(missing('darwin'), null);
});

test('who pays is said right when there is a key in the environment', async () => {
  const words = async (id, env) => (await whoPays(AGENTS[id], '/nowhere', env)).words;
  assert.match(await words('claude', { ANTHROPIC_API_KEY: 'x' }), /API key in your environment, billed by use/);
  assert.match(await words('codex', { CODEX_API_KEY: 'x' }), /API key in your environment, billed by use/);
});

test('on Windows the file that can be started is found first', (t) => {
  const { folder } = box(t);
  for (const name of ['claude', 'claude.cmd']) writeFileSync(join(folder, name), '', { mode: 0o755 });
  assert.equal(resolveOnPath('claude', folder, true), join(folder, 'claude.cmd'));
});
