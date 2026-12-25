import { withPlaces } from './places.mjs';
import { standings } from './standings.mjs';

const TEAM = 3;

/** The club table. The places of a club's three best runners are its points. Fewest points win. */
export function clubTable(runners) {
  const places = new Map();
  for (const { club, place } of standings(runners)) {
    if (club && place !== null) places.set(club, [...(places.get(club) ?? []), place]);
  }
  const rows = [...places]
    .filter(([, list]) => list.length >= TEAM)
    .map(([club, list]) => ({ club, points: list.slice(0, TEAM).reduce((sum, place) => sum + place, 0) }))
    .sort((a, b) => a.points - b.points || a.club.localeCompare(b.club));
  return withPlaces(rows, (row) => row.points);
}
