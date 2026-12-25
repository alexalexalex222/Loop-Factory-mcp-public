import { test } from 'node:test';
import assert from 'node:assert/strict';
import { form } from '../src/form.js';
import { matches } from '../src/matches.js';
import { table } from '../src/table.js';

test('the best team is on top with all its numbers', () => {
  assert.deepEqual(table(matches)[0], {
    conceded: 4, drawn: 0, lost: 1, played: 3, points: 6, scored: 5, team: 'Mill Lane', won: 2
  });
});

test('goal difference decides between teams with the same points', () => {
  const teams = table(matches).map((row) => row.team);
  assert.deepEqual(teams, ['Mill Lane', 'Harbour', 'Hill End', 'Railway']);
});

test('the name decides when everything else is the same', () => {
  const draw = { away: 'Alder', awayGoals: 1, day: '2026-04-01', home: 'Birch', homeGoals: 1 };
  assert.deepEqual(table([draw]).map((row) => row.team), ['Alder', 'Birch']);
});

test('the form is told from the side of the team', () => {
  assert.deepEqual(form(matches, 'Mill Lane').at(-1), {
    against: 'Hill End', day: '2026-03-21', result: 'loss', score: '0-2'
  });
});
