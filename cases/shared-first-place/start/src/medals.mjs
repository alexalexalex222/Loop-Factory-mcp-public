import { standings } from './standings.mjs';

const MEDALS = ['gold', 'silver', 'bronze'];

/** One line for each medal the engraver has to make. */
export function medals(runners) {
  return standings(runners)
    .filter((runner) => runner.place !== null)
    .slice(0, MEDALS.length)
    .map((runner, i) => ({ medal: MEDALS[i], name: runner.name }));
}
