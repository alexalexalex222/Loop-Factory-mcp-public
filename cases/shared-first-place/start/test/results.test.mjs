import test from 'node:test';
import assert from 'node:assert/strict';
import { standings } from '../src/standings.mjs';
import { medals } from '../src/medals.mjs';
import { clubTable } from '../src/clubs.mjs';

const runners = [
  { name: 'Uwe', club: 'Hill', time: '1:02:10' },
  { name: 'Ada', club: 'Hill', time: '44:05' },
  { name: 'Kim', club: 'Lake', time: null },
  { name: 'Bea', club: 'Hill', time: '47:30' },
  { name: 'Leo', club: 'Lake', time: '43:59' }
];

test('fastest first, and no place for who did not finish', () => {
  assert.deepEqual(standings(runners).map(({ place, name }) => [place, name]),
    [[1, 'Leo'], [2, 'Ada'], [3, 'Bea'], [4, 'Uwe'], [null, 'Kim']]);
});

test('three medals', () => {
  assert.deepEqual(medals(runners), [
    { medal: 'gold', name: 'Leo' }, { medal: 'silver', name: 'Ada' }, { medal: 'bronze', name: 'Bea' }
  ]);
});

test('clubs need three finishers', () => {
  assert.deepEqual(clubTable(runners), [{ place: 1, club: 'Hill', points: 9 }]);
});
