// Cases made from a project's own past: only fixes that came with a test, and only when that
// test really fails before the fix and passes after it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { taskFrom } from '../src/try/history.mjs';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const testOf = (body) => `import assert from "node:assert/strict";\nimport * as shop from "../src/shop.mjs";\n${body}\n`;

function shop(t) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'loop-factory-test-')));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const root = join(folder, 'shop');
  for (const name of ['home', 'tmp', 'shop/src', 'shop/test']) mkdirSync(join(folder, name), { recursive: true });
  const env = {
    ...process.env, HOME: join(folder, 'home'), USERPROFILE: join(folder, 'home'), TMPDIR: join(folder, 'tmp'), LOOP_FACTORY_CASES: '',
    GIT_AUTHOR_NAME: 'A', GIT_AUTHOR_EMAIL: 'a@example.com', GIT_COMMITTER_NAME: 'A', GIT_COMMITTER_EMAIL: 'a@example.com'
  };
  const git = (...args) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'core.autocrlf', 'false'); // Windows would rewrite the line ends
  const commit = (message, files) => {
    for (const [file, text] of Object.entries(files)) writeFileSync(join(root, file), text);
    git('add', '-A');
    git('commit', '-qm', message);
  };
  const run = (...args) => {
    const done = spawnSync(process.execPath, [CLI, 'save-case', '--from-history', '--check', 'node test/shop.test.mjs', ...args], { cwd: root, env, encoding: 'utf8' });
    return { code: done.status, text: done.stdout + done.stderr };
  };
  const cases = join(folder, 'home', '.loop-factory', 'cases');
  return { git, commit, run, cases, root, saved: () => (existsSync(cases) ? readdirSync(cases).sort() : []) };
}

const ONE = 'export const fee = () => 5;\n';
const TWO = 'export const fee = (total) => (total > 100 ? 0 : 5);\n';
const THREE = `${TWO}export const giftWrap = (total) => total + 3;\n`;
const FOUR = THREE.replace('total + 3', 'total + 4');
const TEST_1 = testOf('assert.equal(shop.fee(20), 5);');
const TEST_2 = `${TEST_1}assert.equal(shop.fee(120), 0);\n`;
const TEST_3 = `${TEST_2}assert.equal(shop.giftWrap(10), 13);\n`;

function past(t) {
  const it = shop(t);
  it.commit('Start a shop', { 'src/shop.mjs': ONE, 'test/shop.test.mjs': TEST_1, 'CLAUDE.md': 'Never touch the till.\n' });
  it.commit('fix(fees): ship orders over 100 for free (#12)\n\nPeople expect it.\n\nFixes #11\nSigned-off-by: A <a@example.com>', { 'src/shop.mjs': TWO, 'test/shop.test.mjs': TEST_2 });
  it.commit('Write a readme', { 'README.md': 'A shop.\n' });
  it.commit('Let people pay to have a present wrapped', { 'src/shop.mjs': THREE, 'test/shop.test.mjs': TEST_3 });
  it.commit('wip', { 'src/shop.mjs': `${THREE}// later\n`, 'test/shop.test.mjs': `${TEST_3}// later\n` });
  it.commit('Tidy the shop and its test file', { 'src/shop.mjs': THREE, 'test/shop.test.mjs': `${TEST_3}// tidy\n` });
  it.commit('Raise the price of wrapping to 4', { 'src/shop.mjs': FOUR, 'test/shop.test.mjs': TEST_3.replace('13', '15') });
  it.commit('Put the test right', { 'test/shop.test.mjs': TEST_3.replace('13', '14') });
  return it;
}

test('every fix that came with a test becomes a case, and nothing else does', (t) => {
  const { run, saved, cases, git, root } = past(t);
  const head = git('rev-parse', 'HEAD');
  const { code, text } = run();
  assert.equal(code, 0, text);
  assert.deepEqual(saved(), ['let-people-pay-to-have-a-present-wrapped', 'ship-orders-over-100-for-free']);
  assert.match(text, /Looked at 8 commits and saved 2\./);
  assert.match(text, /1 {2}the commit message does not say what the job was/);
  assert.match(text, /1 {2}the check already passed before the fix/);
  assert.match(text, /1 {2}the check still failed after the fix/);
  assert.match(text, /Nothing was sent anywhere/);

  const free = join(cases, 'ship-orders-over-100-for-free');
  assert.equal(readFileSync(join(free, 'start/src/shop.mjs'), 'utf8'), ONE);
  assert.equal(readFileSync(join(free, 'start/test/shop.test.mjs'), 'utf8'), TEST_1, 'the old test stays as it was');
  assert.equal(readFileSync(join(free, 'hidden/test/shop.test.mjs'), 'utf8'), TEST_2);
  assert.equal(existsSync(join(free, 'start/CLAUDE.md')), false, 'the rules under test go there instead');
  assert.equal(existsSync(join(free, 'start/.git')), false, 'the agent can\'t look up the fix');
  assert.equal(JSON.parse(readFileSync(join(free, 'job.json'), 'utf8')).task, 'Make this change to the project in this folder: Ship orders over 100 for free.\n\nPeople expect it.');

  const wrap = JSON.parse(readFileSync(join(cases, 'let-people-pay-to-have-a-present-wrapped/job.json'), 'utf8'));
  assert.match(wrap.task, /Use these names: giftWrap\.$/, 'a name only the test knows has to be in the task');
  assert.equal(git('rev-parse', 'HEAD') + git('status', '--porcelain'), head, 'the project is left as it was');
  assert.ok(existsSync(join(root, 'CLAUDE.md')));

  const again = run();
  assert.equal(again.code, 1);
  assert.match(again.text, /2 {2}you already have it/);
});

test('it stops at the number you asked for, and says so when there is nothing', (t) => {
  const { run, saved, commit } = past(t);
  assert.match(run('--most', '1').text, /and saved 1\./);
  assert.equal(saved().length, 1);
  assert.match(run('a task').text, /leave out the task/);
  assert.match(run('--look', 'x').text, /whole number/);
  commit('Break the shop', { 'src/shop.mjs': 'export const fee = () => 99;\n' });
  assert.match(run().text, /Your check fails on a fresh copy of your last commit/);
  const empty = shop(t);
  empty.commit('Start a shop', { 'src/shop.mjs': ONE, 'test/shop.test.mjs': TEST_1 });
  const { code, text } = empty.run();
  assert.equal(code, 1);
  assert.match(text, /Nothing was saved/);
});

test('a commit message is a task only if it says something', () => {
  const from = (subject, body = '') => taskFrom({ subject, body });
  assert.equal(from('feat(cart)!: keep the cart after a refresh (#4)'), 'Keep the cart after a refresh.');
  assert.equal(from('Round halves up', 'Reviewed-by: A\nCloses #3\nCo-authored-by: B <b@example.com>'), 'Round halves up.');
  for (const vague of ['wip', 'fix', 'fix tests', 'Update shop', 'more fixes', 'v1.2.3']) assert.equal(from(vague), null, vague);
  assert.match(from('Fix it', 'The total was wrong when an order had two discounts at once.'), /two discounts/);
});
