export function shares(trip) {
  const result = {};
  for (const person of trip.people) result[person.name] = { paid: 0, part: 0 };

  for (const cost of trip.costs) {
    const sharers = trip.people.filter((person) => !cost.for || cost.for.includes(person.name));
    const units = sharers.reduce((sum, person) => sum + (person.child ? 1 : 2), 0);
    let left = cost.pence;
    for (const person of sharers) {
      const part = Math.floor((cost.pence * (person.child ? 1 : 2)) / units);
      result[person.name].part += part;
      left -= part;
    }
    result[cost.paidBy].part += left;
    result[cost.paidBy].paid += cost.pence;
  }
  return result;
}

export function balances(trip) {
  const result = {};
  for (const [name, { paid, part }] of Object.entries(shares(trip))) result[name] = paid - part;
  return result;
}
