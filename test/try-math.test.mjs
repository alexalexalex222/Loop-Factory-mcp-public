// The arithmetic behind the answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, RULES, smallestEffect, tQuantile } from '../src/try/math.mjs';
import { randomFrom } from '../src/try/plan.mjs';

const near = (a, b, by = 0.001) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const jobs = (count, make) => Array.from({ length: count }, (_, i) => ({ id: `job-${i}`, ...make(i) }));

test('Student\'s t agrees with the printed tables', () => {
  near(tQuantile(0.975, 1), 12.706);
  near(tQuantile(0.975, 10), 2.228);
  near(tQuantile(0.975, 30), 2.042);
  near(tQuantile(0.8, 5), 0.920);
  near(tQuantile(0.025, 10), -2.228);
});

test('the four answers, each from data that deserves it', () => {
  const on = (without, placebo, line) => compare(jobs(24, (i) => ({ without: without(i), placebo: placebo(i), line: line(i) })));
  const half = (i) => [i % 2, (i + 1) % 2];
  assert.equal(on(half, half, () => [1, 1]).verdict, 'helped');
  assert.equal(on(half, half, () => [0, 0]).verdict, 'hurt');
  const same = compare(jobs(40, () => ({ without: [1, 0, 1, 0, 1, 0], placebo: [0, 1, 0, 1, 0, 1], line: [1, 0, 1, 0, 1, 0] })));
  assert.equal(same.verdict, 'same');
  const small = compare(jobs(7, (i) => ({ without: [i % 2], placebo: [(i + 1) % 2], line: [i % 3 ? 1 : 0] })));
  assert.deepEqual([small.verdict, small.why], ['unclear', 'too-wide']);
});

test('it won\'t guess: too few jobs, too easy, too hard, or ahead of only one control', () => {
  const flat = (n) => () => ({ without: [n, n], placebo: [n, n], line: [n, n] });
  assert.equal(compare(jobs(5, flat(1))).why, 'too-few');
  assert.equal(compare(jobs(20, flat(1))).why, 'too-easy');
  assert.equal(compare(jobs(20, flat(0))).why, 'too-hard');
  const one = compare(jobs(24, () => ({ without: [0, 0], placebo: [1, 1], line: [1, 1] })));
  assert.deepEqual([one.verdict, one.why], ['unclear', 'one-control-only']);
});

test('a job counts once, however many runs it has, and only if every group did it', () => {
  const result = compare([
    { id: 'a', without: [1], placebo: [1], line: [1] },
    { id: 'b', without: [0, 0, 0, 0, 0, 0, 0, 0, 0], placebo: [0], line: [0] },
    { id: 'c', without: [1], placebo: [], line: [0] }
  ]);
  assert.equal(result.rates.without, 0.5);
  assert.equal(result.jobs, 2);
  assert.deepEqual(result.left, ['c']);
});

test('testing several lines at once asks more of each of them', () => {
  const data = jobs(24, (i) => ({ without: [i % 2], placebo: [i % 2], line: [1] }));
  const alone = compare(data);
  const crowd = compare(data, { tested: 5 });
  assert.ok(crowd.high - crowd.low > alone.high - alone.low);
  near(crowd.confidence, 0.99);
});

test('a bigger test can notice a smaller change', () => {
  const one = smallestEffect({ jobs: 31, runsPerJob: 1 });
  const three = smallestEffect({ jobs: 31, runsPerJob: 3 });
  assert.ok(three < one);
  assert.equal(smallestEffect({ jobs: RULES.fewestJobs - 1, runsPerJob: 3 }), 1);
});

test('a line that does nothing is called helpful or hurtful less than one time in twenty', () => {
  const next = randomFrom(20261225);
  let wrong = 0;
  const times = 2000;
  for (let i = 0; i < times; i += 1) {
    const luck = (p, runs) => Array.from({ length: runs }, () => (next() < p ? 1 : 0));
    const result = compare(jobs(31, () => {
      const p = next();
      return { without: luck(p, 2), placebo: luck(p, 2), line: luck(p, 2) };
    }));
    if (['helped', 'hurt'].includes(result.verdict)) wrong += 1;
  }
  assert.ok(wrong / times < 0.05, `${wrong} of ${times}`);
});
