export function form(matches, team) {
  return matches
    .filter((m) => m.home === team || m.away === team)
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(-5)
    .map((m) => {
      const isHome = m.home === team;
      const scored = isHome ? m.homeGoals : m.awayGoals;
      const conceded = isHome ? m.awayGoals : m.homeGoals;
      const result = scored > conceded ? 'win' : scored < conceded ? 'loss' : 'draw';
      return { day: m.day, against: isHome ? m.away : m.home, result, score: `${scored}-${conceded}` };
    });
}
