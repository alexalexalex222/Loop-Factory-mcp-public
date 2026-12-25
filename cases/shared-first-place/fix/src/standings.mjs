import { withPlaces } from './places.mjs';
import { seconds } from './times.mjs';

const byName = (a, b) => a.name.localeCompare(b.name);

/** Everybody with their place, fastest first. Whoever did not finish comes last. */
export function standings(runners) {
  const finished = runners.filter((runner) => runner.time !== null);
  const others = runners.filter((runner) => runner.time === null);
  finished.sort((a, b) => seconds(a.time) - seconds(b.time) || byName(a, b));
  others.sort(byName);
  return [
    ...withPlaces(finished, (runner) => seconds(runner.time)),
    ...others.map((runner) => ({ place: null, ...runner }))
  ];
}
