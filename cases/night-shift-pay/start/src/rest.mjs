const REST_HOURS = 11;

/** Did somebody have enough time off between the end of one shift and the start of the next? */
export function enoughRest(before, after) {
  const off = new Date(`${after.from}Z`) - new Date(`${before.to}Z`);
  return off >= REST_HOURS * 60 * 60 * 1000;
}
