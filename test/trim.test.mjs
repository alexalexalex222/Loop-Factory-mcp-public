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

test('every answer has words, whatever was asked and however it came out', async () => {
  const { answerFrom } = await import('../src/try/answer.mjs');
  const jobs = Array.from({ length: 12 }, (_, i) => ({ id: `job-${i}`, title: `Job ${i}`, set: 'shipped' }));
  const outcomes = {
    helped: () => ({ without: [0, 0], placebo: [0, 0], line: [1, 1] }),
    hurt: () => ({ without: [1, 1], placebo: [1, 1], line: [0, 0] }),
    same: (i) => { const list = Array(9).fill(i % 2); return { without: list, placebo: list, line: list }; },
    'too-easy': () => ({ without: [1, 1], placebo: [1, 1], line: [1, 1] }),
    'too-hard': () => ({ without: [0, 0], placebo: [0, 0], line: [0, 0] }),
    'too-few': (i) => (i < 3 ? { without: [1], placebo: [0], line: [1] } : {}),
    'one-control-only': () => ({ without: [0, 0], placebo: [1, 1], line: [1, 1] }),
    'too-wide': (i) => ({ without: [i % 2], placebo: [Number(i % 3 === 0)], line: [Number(i % 4 < 2)] })
  };
  for (const question of ['line', 'rewrite', 'trim']) {
    for (const cut of question === 'trim' ? [1, 2] : [0]) {
      for (const [name, passes] of Object.entries(outcomes)) {
        const plan = {
          question, agent: 'codex', model: 'm', measure: { kind: 'done-right' }, jobs, runsPerJob: 2,
          ...(cut ? { cut: Array.from({ length: cut }, (_, i) => ({ n: i + 1, text: `Rule ${i + 1}.` })), file: 'CLAUDE.md' } : {}),
          groups: [{ id: 'without', kind: 'without' }, { id: 'placebo', kind: 'placebo', text: 'Filler.' }, { id: 'line', kind: 'line', placebo: 'placebo', text: 'A line.' }]
        };
        const runs = jobs.flatMap((job, i) => Object.entries(passes(i)).flatMap(([group, list]) => list.map((pass, n) => ({
          key: `${job.id}/${group}/${n}`, job: job.id, group, pass, counted: true, seconds: 5, at: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z`, steps: [], changes: [], checks: []
        }))));
        const [answer] = answerFrom(plan, runs).answers;
        assert.equal(answer.kind, name);
        for (const part of ['headline', 'because', 'range']) assert.ok(answer[part] && !/undefined|null/.test(answer[part]), `${question} ${name} ${part}: ${answer[part]}`);
      }
    }
  }
});

test('a trim that can\'t tell still ends with a page', (t) => {
  const { trim, results } = desk(t, { chance: 0.5 });
  const three = readdirSync(new URL('../cases/', import.meta.url), { withFileTypes: true }).filter((entry) => entry.isDirectory() && existsSync(new URL(`../cases/${entry.name}/job.json`, import.meta.url))).slice(0, 3).map((entry) => entry.name).join(',');
  const { code, text } = trim('--cut', '1,2', '--yes', '--runs', '1', '--jobs', three);
  assert.equal(code, 0, text);
  assert.match(text, /This test couldn’t tell\./);
  assert.match(text, /with them/);
  assert.doesNotMatch(text, /with the line/);
  assert.ok(existsSync(join(results, 'trim-claude', 'result.html')));
});

test('a page about several rules speaks of them as several', (t) => {
  const { trim, results } = desk(t, { chance: 0.5 });
  const two = trim('--cut', '1,2', '--yes', '--runs', '1', '--jobs', readdirSync(new URL('../cases/', import.meta.url), { withFileTypes: true }).filter((entry) => existsSync(new URL(`../cases/${entry.name}/job.json`, import.meta.url))).slice(0, 2).map((entry) => entry.name).join(','));
  assert.equal(two.code, 0, two.text);
  const page = readFileSync(join(results, 'trim-claude', 'result.html'), 'utf8');
  assert.doesNotMatch(page, /these rules (was|matters|guards|behaves|does)\b/);
  assert.doesNotMatch(page, /than without it\b/);
  assert.doesNotMatch(page, /\w\.\. /);
  assert.doesNotMatch(page, /100 jobs in 100/);
});
