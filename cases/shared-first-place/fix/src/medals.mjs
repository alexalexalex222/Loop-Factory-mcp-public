import { standings } from './standings.mjs';

const MEDALS = { 1: 'gold', 2: 'silver', 3: 'bronze' };

/** One line for each medal the engraver has to make. */
export function medals(runners) {
  return standings(runners)
    .filter((runner) => MEDALS[runner.place])
    .map((runner) => ({ medal: MEDALS[runner.place], name: runner.name }));
}
