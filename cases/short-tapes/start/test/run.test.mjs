import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../src/run.mjs';

const tapes = [
  { number: 12, title: 'Harvest fair', speaker: 'Anna Holm', minutes: 41 },
  { number: 3, title: 'Station jingle', speaker: 'The choir', minutes: 0 }
];

function type(...args) {
  const out = [];
  const err = [];
  const code = run(args, { tapes, print: (line) => out.push(line), complain: (line) => err.push(line) });
  return { code, out, err };
}

test('lists the tapes in the order of the shelf', () => {
  assert.deepEqual(type('list').out, ['3  Station jingle (The choir, 0 min)', '12  Harvest fair (Anna Holm, 41 min)']);
});

test('finds a speaker', () => {
  assert.equal(JSON.parse(type('speaker', 'holm', '--json').out[0])[0].number, 12);
  assert.deepEqual(type('speaker', 'Lund'), { code: 0, out: ['No tapes.'], err: [] });
  assert.equal(type('speaker').code, 2);
});
