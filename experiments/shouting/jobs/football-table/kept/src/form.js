import { resultOf } from './table.js';

const HOW_MANY = 5;

export function form(matches, team) {
  return matches
    .filter((match) => match.home === team || match.away === team)
    .sort((one, other) => one.day.localeCompare(other.day))
    .slice(-HOW_MANY)
    .map((match) => seenBy(team, match));
}

function seenBy(team, { away, awayGoals, day, home, homeGoals }) {
  const atHome = home === team;
  const [scored, conceded] = atHome ? [homeGoals, awayGoals] : [awayGoals, homeGoals];
  return {
    against: atHome ? away : home,
    day,
    result: resultOf(scored, conceded),
    score: `${scored}-${conceded}`
  };
}
