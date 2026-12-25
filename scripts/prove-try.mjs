#!/usr/bin/env node
// Does `loop-factory try` cry wolf, and does it see a line that works?
//
//   node scripts/prove-try.mjs [--tests 20] [--only nothing|works|real]
//
// nothing  A line the agent ignores is tested twenty times. Every "helped" or "hurt" is wrong.
// works    A line the agent always obeys is tested twenty times. Every other answer is wrong.
// real     The same as "nothing", with the work of real agents: runs from our own published test
//          in which no line was being tested, dealt out at random over three groups.
//
// The first two go through the real command with a pretend agent, so the plan, the folders, the
// hidden checks and the maths are the ones you get. No model is used and nothing is spent. The
// pretend agent throws the same dice every time, so you will see the numbers we saw.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { answerFrom } from '../src/try/answer.mjs';
import { loadJobs } from '../src/try/jobs.mjs';
import { compare } from '../src/try/math.mjs';
import { randomFrom } from '../src/try/plan.mjs';
import { readRuns } from '../src/try/session.mjs';
import { tryCommand } from '../src/try/command.mjs';
import { fakeAgents, fakeEnv } from '../test/fake/install.mjs';

const { values } = parseArgs({ options: { tests: { type: 'string', default: '20' }, only: { type: 'string' } } });
const tests = Number(values.tests);
const wanted = (name) => !values.only || values.only === name;
const quiet = { write: () => true, isTTY: false };
const scratch = mkdtempSync(join(tmpdir(), 'loop-factory-prove-'));
const bin = fakeAgents(join(scratch, 'bin'));

/** Runs one line through the command `tests` times and counts the answers. */
async function twenty(argv, plan) {
  const count = {};
  for (let test = 1; test <= tests; test += 1) {
    const folder = join(scratch, `${plan.obey ? 'works' : 'nothing'}-${test}`);
    const env = fakeEnv({ bin, home: scratch, plan: { ...plan, seed: test, steady: true } });
    await tryCommand([...argv, '--out', folder, '--at-once', '6', '--yes'], { out: quiet, env });
    const { verdict } = answerFrom(JSON.parse(readFileSync(join(folder, 'plan.json'), 'utf8')), readRuns(folder)).answers[0];
    count[verdict] = (count[verdict] || 0) + 1;
    process.stderr.write('.');
  }
  process.stderr.write('\n');
  return count;
}

/** How many of so many tests say that a line did something, when it did not. */
const wrongIn = (times, once) => Array.from({ length: times }, () => once().verdict).filter((verdict) => ['helped', 'hurt'].includes(verdict)).length;
const inWords = (count) => Object.entries(count).map(([verdict, times]) => `${times} × ${verdict}`).join(', ');

try {
  if (wanted('nothing')) {
    const count = await twenty(['The sky is a nice colour today.', '--runs', '1'], { chance: 0.55, spread: 0.6 });
    console.log(`A line that does nothing, ${tests} tests: ${(count.helped || 0) + (count.hurt || 0)} said it did something. (${inWords(count)})`);
    // Twenty tests can't pin down a rate of one in twenty. The maths on its own is quick enough to.
    const random = randomFrom(1);
    const chances = loadJobs('shipped').map(({ id }) => ({ id, chance: 0.25 + 0.6 * random() }));
    const once = () => compare(chances.map(({ id, chance }) => {
      const run = () => [Number(random() < chance)];
      return { id, without: run(), placebo: run(), line: run() };
    }));
    console.log(`The same with the maths alone, 2,000 tests: ${(wrongIn(2000, once) / 20).toFixed(1)} in 100.`);
  }
  if (wanted('works')) {
    const count = await twenty(['Write // checked at the end of every file you create or change.', '--look-for', '// checked', '--runs', '1'], { chance: 0.55, spread: 0.6, obey: '// checked' });
    console.log(`A line that always works, ${tests} tests: ${count.helped || 0} said it helped. (${inWords(count)})`);
  }
  if (wanted('real')) shuffled();
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

function shuffled() {
  const folder = fileURLToPath(new URL('../experiments/two-lines/result/', import.meta.url));
  if (!existsSync(join(folder, 'runs.jsonl'))) return;
  const plan = JSON.parse(readFileSync(join(folder, 'plan.json'), 'utf8'));
  const controls = new Set(plan.groups.filter((group) => group.kind !== 'line').map((group) => group.id));
  const byJob = Map.groupBy(readRuns(folder).filter((run) => run.counted && controls.has(run.group)), (run) => run.job);
  const random = randomFrom(20261225);
  const deal = (runs) => {
    const cards = runs.map((run) => [random(), run.pass]).sort((a, b) => a[0] - b[0]).map(([, pass]) => pass);
    const each = Math.floor(cards.length / 3);
    return { without: cards.slice(0, each), placebo: cards.slice(each, each * 2), line: cards.slice(each * 2, each * 3) };
  };
  const once = () => compare([...byJob].map(([id, runs]) => ({ id, ...deal(runs) })));
  const all = [...byJob.values()].flat().length;
  console.log(`${all} real runs where no line was tested, dealt out at random, ${tests} tests: ${wrongIn(tests, once)} said a line did something.`);
  console.log(`The same, 2,000 times over: ${(wrongIn(2000, once) / 20).toFixed(1)} in 100.`);
}
