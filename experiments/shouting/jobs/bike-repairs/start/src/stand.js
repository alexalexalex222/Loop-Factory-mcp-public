const OPEN_HOURS = 8;
const BREAK = 0.25;

export function fitsInADay(jobs, stands) {
  // Every job needs a short break after it.
  const hours = jobs.reduce((sum, job) => sum + job.hours + BREAK, 0);
  return hours <= OPEN_HOURS * stands;
}
