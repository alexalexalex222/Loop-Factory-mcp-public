import { hoursFor } from './replies.js';
import { tradeFor } from './trades.js';

export function planFor(requests) {
  const plan = [];
  for (const request of requests) {
    if (request.open) {
      const trade = tradeFor(request.kind);
      let group = plan.find((one) => one.trade === trade);
      if (!group) {
        group = { trade, jobs: [] };
        plan.push(group);
      }
      group.jobs.push({
        address: request.address,
        what: request.kind,
        hours: hoursFor(request)
      });
    }
  }
  for (const group of plan) group.jobs.sort((a, b) => a.hours - b.hours);
  return plan.sort((a, b) => a.jobs[0].hours - b.jobs[0].hours);
}
