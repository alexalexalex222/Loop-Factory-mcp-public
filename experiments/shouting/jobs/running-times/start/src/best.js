export function best(runs, km) {
  return runs
    .filter((run) => run.km === km)
    .toSorted((one, other) => one.seconds - other.seconds)
    .at(0);
}
