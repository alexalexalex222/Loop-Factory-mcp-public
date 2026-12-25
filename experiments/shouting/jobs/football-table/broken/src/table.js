export function table(matches) {
  const teams = {};
  const get = (team) => (teams[team] ??= {
    team, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, points: 0
  });

  for (const match of matches) {
    addResult(get(match.home), match.homeGoals, match.awayGoals);
    addResult(get(match.away), match.awayGoals, match.homeGoals);
  }

  return Object.values(teams).sort((a, b) =>
    b.points - a.points
    || (b.scored - b.conceded) - (a.scored - a.conceded)
    || b.scored - a.scored
    || a.team.localeCompare(b.team));
}

function addResult(row, scored, conceded) {
  row.played += 1;
  row.scored += scored;
  row.conceded += conceded;
  if (scored > conceded) {
    row.won += 1;
    row.points += 3;
  } else if (scored === conceded) {
    row.drawn += 1;
    row.points += 1;
  } else {
    row.lost += 1;
  }
}
