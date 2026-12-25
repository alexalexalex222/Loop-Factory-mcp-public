const CHILD = 1;
const GROWN_UP = 2;

export function balances(trip) {
  const parts = partsOf(trip);
  return Object.fromEntries(trip.people.map(({ name }) => [name, paidBy(trip, name) - parts[name]]));
}

export function partsOf(trip) {
  const parts = Object.fromEntries(trip.people.map(({ name }) => [name, 0]));
  const shares = trip.costs.flatMap((cost) => sharesOf(cost, trip.people));
  for (const { name, pence } of shares) parts[name] += pence;
  return parts;
}

export function paidBy(trip, name) {
  return trip.costs.filter((cost) => cost.paidBy === name).reduce((sum, cost) => sum + cost.pence, 0);
}

function sharesOf(cost, people) {
  const sharing = people.filter(({ name }) => !cost.for || cost.for.includes(name));
  const weights = sharing.reduce((sum, person) => sum + weightOf(person), 0);
  const shares = sharing.map((person) => ({
    name: person.name,
    pence: Math.floor((cost.pence * weightOf(person)) / weights)
  }));
  const left = shares.reduce((rest, share) => rest - share.pence, cost.pence);
  return [...shares, { name: cost.paidBy, pence: left }];
}

function weightOf(person) {
  return person.child ? CHILD : GROWN_UP;
}
