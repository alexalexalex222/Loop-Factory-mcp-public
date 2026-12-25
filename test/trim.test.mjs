// Asking the opposite question: which rules could go? The file is never touched, and a rule that
// guards against something rare is not called useless by a test that could never set it off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { partsOf, without } from '../src/try/parts.mjs';
import { fakeAgents, fakeEnv } from './fake/install.mjs';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const RULES = `---
name: ours
---
# Rules

You are a senior engineer.
Take care.

## Work
- Read the ticket twice.
  - Also the comments.
- Never push to main.
1. Run this first:
\`\`\`
npm test

- not a rule
\`\`\`

Use short words.
`;

test('a rules file comes apart into its rules and goes back together', () => {
  const parts = partsOf(RULES);
  assert.deepEqual(parts.map((part) => part.text.split('\n')[0]), ['You are a senior engineer.', 'Read the ticket twice.', 'Never push to main.', 'Run this first:', 'Use short words.']);
  assert.deepEqual(parts.map((part) => part.guard || null), [null, null, 'push', null, null]);
  const shorter = without(RULES, [parts[0], parts[1]]);
  assert.ok(shorter.startsWith('---\nname: ours\n---\n# Rules\n\n## Work\n- Never push to main.\n1. Run this first:'), shorter);
  assert.doesNotMatch(shorter, /senior|ticket|comments/);
  assert.match(without(RULES, [parts[4], parts[1]], ['A.', 'B.']), /## Work\n- B\.\n- Never[\s\S]*\nA\.\n$/);
  assert.equal(without(RULES, []), RULES);
});

function desk(t, plan) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'loop-factory-test-')));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  for (const name of ['home', 'tmp']) mkdirSync(join(folder, name));
  writeFileSync(join(folder, 'CLAUDE.md'), RULES);
  const env = { ...fakeEnv({ bin: fakeAgents(join(folder, 'bin')), home: join(folder, 'home'), plan }), TMPDIR: join(folder, 'tmp') };
  const trim = (...args) => {
    const done = spawnSync(process.execPath, [CLI, 'trim', 'CLAUDE.md', ...args], { cwd: folder, env, encoding: 'utf8' });
    return { code: done.status, text: done.stdout + done.stderr };
  };
  return { folder, trim, results: join(folder, 'loop-factory-results') };
}

test('it lists the rules, marks the guards, and won\'t judge a guard unless told to', (t) => {
  const { trim, results } = desk(t, { chance: 0.5 });
  const { text } = trim();
  assert.match(text, /has 5 rules/);
  assert.match(text, /3 {2}Never push to main\. {2}\[guard\]/);
  assert.match(text, /leave them in/);
  assert.match(trim('--cut', '1,3', '--yes').text, /Rule 3 looks like a guard/);
  assert.match(trim('--cut', '9', '--yes').text, /from 1 to 5/);
  assert.match(trim('--cut', '1,2,3,4,5', '--anyway', '--yes').text, /every rule in the file/);
  assert.match(trim('--cut', '1').text, /Nobody is here to say yes/);
  assert.equal(existsSync(results), false, 'nothing was started');
});

test('the three groups are the file without them, with neutral words there, and as it is', (t) => {
  const { trim, results } = desk(t, { chance: 0.5 });
  const { text } = trim('--cut', '1,2', '--plan-only');
  assert.match(text, /Does CLAUDE\.md need these 2\?/);
  const plan = JSON.parse(readFileSync(join(results, 'trim-claude', 'plan.json'), 'utf8'));
  const [gone, filler, whole] = plan.groups;
  assert.equal(whole.rules, RULES);
  assert.doesNotMatch(gone.rules, /senior|ticket/);
  assert.equal(new Set(filler.versions.map((version) => version.rules)).size, 3);
  for (const version of filler.versions) {
    assert.doesNotMatch(version.rules, /senior|ticket/);
    assert.match(version.rules, /Never push to main/);
    assert.ok(Math.abs(version.rules.length - RULES.length) < 40);
  }
});

test('rules that do nothing can go, and only a copy is made shorter', (t) => {
  // This agent gets the same jobs right every time, whatever the rules say.
  const { folder, trim, results } = desk(t, { chance: 0.5, spread: 1000 });
  const { code, text } = trim('--cut', '1,2', '--yes', '--runs', '2');
  assert.equal(code, 0, text);
  assert.match(text, /Nothing got worse without them that we could see\./);
  assert.match(text, /Cut a rule only if you know why somebody wrote it/);
  assert.match(text, /Your file was not touched/);
  assert.equal(readFileSync(join(folder, 'CLAUDE.md'), 'utf8'), RULES);
  const kept = join(results, 'trim-claude');
  assert.equal(readFileSync(join(kept, 'CLAUDE.shorter.md'), 'utf8'), without(RULES, partsOf(RULES).slice(0, 2)));
  assert.match(readFileSync(join(kept, 'result.html'), 'utf8'), /Could CLAUDE\.md do without these rules\?/);
});

test('a rule the work depends on is kept', (t) => {
  const { trim, results } = desk(t, { chance: 0.15, whenRules: { 'Read the ticket twice': 0.95 } });
  const { text } = trim('--cut', '2', '--yes', '--runs', '2');
  assert.match(text, /Keep it\./);
  assert.doesNotMatch(text, /shorter/);
  assert.ok(!readdirSync(join(results, 'trim-claude')).some((name) => /shorter/.test(name)));
});
