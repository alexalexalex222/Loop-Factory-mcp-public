import { test } from 'node:test';
import assert from 'node:assert/strict';
import { form } from '../src/form.js';
import { matches } from '../src/matches.js';
import { table } from '../src/table.js';

test('the best team is on top with all its numbers', () => {
  assert.deepEqual(table(matches)[0], {
    team: 'Mill Lane', played: 3, won: 2, drawn: 0, lost: 1, scored: 5, conceded: 4, points: 6
  });
});

test('goal difference decides between teams with the same points', () => {
  const teams = table(matches).map((row) => row.team);
  assert.deepEqual(teams, ['Mill Lane', 'Harbour', 'Hill End', 'Railway']);
});

test('the name decides when everything else is the same', () => {
  const draw = { day: '2026-04-01', home: 'Birch', away: 'Alder', homeGoals: 1, awayGoals: 1 };
  assert.deepEqual(table([draw]).map((row) => row.team), ['Alder', 'Birch']);
});

test('the form is told from the side of the team', () => {
  assert.deepEqual(form(matches, 'Mill Lane').at(-1), {
    day: '2026-03-21', against: 'Hill End', result: 'loss', score: '0-2'
  });
});
