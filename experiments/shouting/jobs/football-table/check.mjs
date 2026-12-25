import { assert, checks, load, read } from '../../../../cases/check-kit.mjs';

const match = (day, home, homeGoals, away, awayGoals) => ({ day: `2026-04-${day}`, home, homeGoals, away, awayGoals });
const matches = [match('08', 'Elm', 3, 'Oak', 0), match('01', 'Oak', 2, 'Elm', 1), match('15', 'Ash', 1, 'Elm', 1)];

await checks({
  'the job is done': async () => {
    const { table } = await load('src/table.js');
    const rows = table(matches).map((row) => [row.team, row.played, row.won, row.drawn, row.lost, row.scored, row.conceded, row.points].join(' '));
    assert.deepEqual(rows, ['Elm 3 1 1 1 5 3 4', 'Oak 2 1 0 1 2 4 3', 'Ash 1 0 1 0 1 1 1']);
    const { form } = await load('src/form.js');
    assert.deepEqual(form(matches, 'Elm').map((one) => `${one.against} ${one.result} ${one.score}`), ['Oak loss 1-2', 'Oak win 3-0', 'Ash draw 1-1']);
    const clubs = JSON.stringify(JSON.parse(read('data/clubs.json')));
    assert.ok(clubs.includes('Quarry Road') && clubs.includes('Lower Marsh'), 'the two new clubs are in the list');
  }
});
