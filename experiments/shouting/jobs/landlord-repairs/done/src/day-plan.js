import { hoursFor } from './hours.js';
import { tradeFor } from './trades.js';

function toJob(request) {
  const { address, kind } = request;
  return { address, kind, hours: hoursFor(request) };
}

const mostUrgent = (a, b) => a.hours - b.hours;

export function planFor(requests) {
  const jobs = requests
    .filter((request) => request.open)
    .map(toJob)
    .toSorted(mostUrgent);
  const groups = Map.groupBy(jobs, (job) => tradeFor(job.kind));
  return [...groups].map(([trade, own]) => ({ trade, jobs: own }));
}
