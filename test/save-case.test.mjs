// Keeping a job from a person's own project: proven both ways, or not kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeAgents, fakeEnv } from './fake/install.mjs';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const TASK = 'Orders over 100 should ship free';
const CHECK = 'node test/shipping.test.mjs';
const BROKEN = 'export const shipping = (total) => 5;\n';
const FIXED = 'export const shipping = (total) => (total > 100 ? 0 : 5);\n';
const NEW_TEST = 'import assert from "node:assert/strict";\nimport { shipping } from "../src/shipping.mjs";\nassert.equal(shipping(120), 0);\nassert.equal(shipping(20), 5);\n';

function project(t) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'loop-factory-test-')));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const root = join(folder, 'shop');
  for (const name of ['home', 'tmp', 'shop/src', 'shop/test']) mkdirSync(join(folder, name), { recursive: true });
  const env = {
    ...fakeEnv({ bin: fakeAgents(join(folder, 'bin')), home: join(folder, 'home'), plan: { chance: 0.5 } }), TMPDIR: join(folder, 'tmp'),
    GIT_AUTHOR_NAME: 'A', GIT_AUTHOR_EMAIL: 'a@example.com', GIT_COMMITTER_NAME: 'A', GIT_COMMITTER_EMAIL: 'a@example.com'
  };
  const git = (...args) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8' });
  const write = (file, text) => writeFileSync(join(root, file), text);
  write('src/shipping.mjs', BROKEN);
  write('.gitignore', '.env\n');
  write('.env', 'SECRET=not-for-the-case\n');
  git('init', '-q');
  git('config', 'core.autocrlf', 'false'); // Windows would rewrite the line ends
  git('add', '.');
  git('commit', '-qm', 'Shop');
  const save = (...args) => {
    const done = spawnSync(process.execPath, [CLI, 'save-case', ...args], { cwd: root, env, encoding: 'utf8' });
    return { code: done.status, text: done.stdout + done.stderr };
  };
  const cases = join(folder, 'home', '.loop-factory', 'cases');
  return { folder, root, env, git, write, save, cases, saved: () => (existsSync(cases) ? readdirSync(cases) : []) };
}

test('keeps the files from before the fix, hides the new test, and says what it holds', (t) => {
  const { write, save, cases, git, folder } = project(t);
  write('src/shipping.mjs', FIXED);
  write('test/shipping.test.mjs', NEW_TEST);
  const status = git('status', '--porcelain');
  const { code, text } = save(TASK, '--check', CHECK);
  assert.equal(code, 0, text);
  assert.match(text, /The check fails before the fix, twice\./);
  assert.match(text, /The check passes after the fix, twice\./);
  assert.match(text, /holds a copy of your code: \d+ files/);
  assert.match(text, /Nothing was sent anywhere/);
  const kept = join(cases, 'orders-over-100-should-ship-free');
  assert.equal(readFileSync(join(kept, 'start/src/shipping.mjs'), 'utf8'), BROKEN);
  assert.equal(existsSync(join(kept, 'start/test/shipping.test.mjs')), false, 'the agent must not see the test');
  assert.equal(readFileSync(join(kept, 'hidden/test/shipping.test.mjs'), 'utf8'), NEW_TEST);
  assert.equal(existsSync(join(kept, 'start/.env')), false, 'ignored files stay out');
  assert.equal(git('status', '--porcelain'), status, 'the project is left as it was');
  assert.deepEqual(readdirSync(join(folder, 'tmp')), []);
});

test('works from the last commit too', (t) => {
  const { write, save, git, saved } = project(t);
  write('src/shipping.mjs', FIXED);
  write('test/shipping.test.mjs', NEW_TEST);
  git('add', '.');
  git('commit', '-qm', 'Free shipping over 100');
  const { code, text } = save(TASK, '--check', CHECK, '--name', 'free-shipping');
  assert.equal(code, 0, text);
  assert.match(text, /After {3}\w+ Free shipping over 100/);
  assert.deepEqual(saved(), ['free-shipping']);
  assert.match(save(TASK, '--check', CHECK, '--name', 'free-shipping').text, /already have a case called free-shipping/);
});

test('refuses a check that proves nothing', (t) => {
  const { write, save, saved } = project(t);
  assert.match(save(TASK, '--check', CHECK).text, /no commit before this one/);
  write('src/shipping.mjs', FIXED);
  write('test/shipping.test.mjs', NEW_TEST);
  assert.match(save(TASK, '--check', 'node --version').text, /already passes on the files from before the fix/);
  assert.match(save(TASK, '--check', 'node -e "process.exit(1)"').text, /still fails after the fix/);
  assert.match(save(TASK, '--check', 'node missing.mjs').text, /still fails after the fix/);
  assert.match(save(TASK).text, /needs a --check/);
  assert.deepEqual(saved(), []);
});

test('a saved case can be tested on, and its own test can\'t be rewritten by the agent', (t) => {
  const { write, save, cases, env, folder } = project(t);
  write('src/shipping.mjs', FIXED);
  write('test/shipping.test.mjs', NEW_TEST);
  save(TASK, '--check', CHECK);
  const out = join(folder, 'out');
  const done = spawnSync(process.execPath, [CLI, 'try', 'Be brief.', '--cases', 'mine', '--runs', '1', '--yes', '--out', out], { cwd: folder, env, encoding: 'utf8' });
  assert.match(done.stdout, /1 of them saved by you\. Their code goes to Claude Code/);
  const runs = readFileSync(join(out, 'runs.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(runs.length, 3);
  assert.ok(runs.every((run) => run.pass === 0 && run.checks[0].name === CHECK), 'the pretend agent has no fix for this one');
  assert.ok(existsSync(cases));
});

test('a failed check shows what failed, not the totals at the end', async () => {
  const { failedPart } = await import('../src/try/check.mjs');
  const totals = Array.from({ length: 20 }, (_, i) => `# total ${i}`).join('\n');
  assert.match(failedPart(`ok 1 - fine\nnot ok 2 - two spaces\n  error: "'al' == 'AL'"\n${totals}`), /^not ok 2 - two spaces\n {2}error/);
  assert.match(failedPart(`✔ fine\n✖ two spaces\n${totals}\n✖ failing tests:\n\n✖ two spaces\n  AssertionError: 'al' == 'AL'`), /^✖ failing tests:[\s\S]*AssertionError/);
  assert.match(failedPart(`collected 2 items\n=== FAILURES ===\nE  assert 'al' == 'AL'\n${totals}`), /assert 'al'/);
  assert.match(failedPart(`${totals}\nthread main panicked at src/lib.rs:4:\nassertion failed\n${totals}`), /^thread main panicked/);
  assert.match(failedPart(`${totals}\nsrc/a.ts(3,7): error TS2322: no\n${totals}`), /^src\/a\.ts/);
  assert.match(failedPart(`${totals}\n\u001b[31m✖ two spaces\u001b[39m\n${totals}`), /^✖ two spaces\n/);
  assert.match(failedPart(`${totals}\nnothing we know`), /nothing we know$/);
});
