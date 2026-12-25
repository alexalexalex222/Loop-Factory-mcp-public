const POINTS = { draw: 1, loss: 0, win: 3 };
const COLUMN = { draw: 'drawn', loss: 'lost', win: 'won' };

export function table(matches) {
  const rows = new Map();
  for (const { away, awayGoals, home, homeGoals } of matches) {
    add(rows, home, homeGoals, awayGoals);
    add(rows, away, awayGoals, homeGoals);
  }
  return [...rows.values()].sort(bestFirst);
}

export function resultOf(scored, conceded) {
  if (scored === conceded) return 'draw';
  return scored > conceded ? 'win' : 'loss';
}

function add(rows, team, scored, conceded) {
  const empty = { conceded: 0, drawn: 0, lost: 0, played: 0, points: 0, scored: 0, team, won: 0 };
  const row = rows.get(team) ?? empty;
  const result = resultOf(scored, conceded);
  row.played += 1;
  row[COLUMN[result]] += 1;
  row.points += POINTS[result];
  row.scored += scored;
  row.conceded += conceded;
  rows.set(team, row);
}

function bestFirst(one, other) {
  return other.points - one.points
    || difference(other) - difference(one)
    || other.scored - one.scored
    || one.team.localeCompare(other.team);
}

function difference(row) {
  return row.scored - row.conceded;
}
