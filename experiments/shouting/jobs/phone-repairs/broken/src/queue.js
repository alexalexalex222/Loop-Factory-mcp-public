import { hoursFor } from './faults.js';

export function queue(tickets) {
  return tickets.filter((ticket) => ticket.state === 'waiting').sort(compareTickets);
}

function compareTickets(a, b) {
  const knownA = hoursFor(a.fault) !== undefined;
  const knownB = hoursFor(b.fault) !== undefined;
  if (knownA !== knownB) return knownA ? -1 : 1;
  if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
  if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
  return a.since.localeCompare(b.since);
}
