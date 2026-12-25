import { endOf, startOf } from './clock.mjs';

const REST_HOURS = 11;

/** Did somebody have enough time off between the end of one shift and the start of the next? */
export function enoughRest(before, after) {
  const off = startOf(after) - endOf(before);
  return off >= REST_HOURS * 60 * 60 * 1000;
}
