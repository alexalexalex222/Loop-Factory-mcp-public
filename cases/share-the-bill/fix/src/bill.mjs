/** What the whole table owes for its items, in cents. */
export function itemsTotal(bill) {
  return bill.items.reduce((sum, item) => sum + item.cents, 0);
}

/** What each person pays, in whole cents. The rules are in docs/sharing.md. */
export function shareBill(bill, people) {
  const items = itemsTotal(bill);
  const discount = bill.discountCents ?? 0;
  const nothing = Object.fromEntries(people.map((person) => [person, 0]));

  for (const item of bill.items) {
    for (const person of item.by ?? []) {
      if (!people.includes(person)) throw new Error(`${person} is not at this table (${item.name})`);
    }
  }
  if (items === 0 || discount > items) return nothing;

  // Work in a unit small enough that every share is a whole number of units.
  const unit = bill.items.reduce((all, item) => lcm(all, (item.by ?? people).length), 1);
  const had = { ...nothing };
  for (const item of bill.items) {
    const by = item.by ?? people;
    for (const person of by) had[person] += (item.cents * unit) / by.length;
  }

  const tip = Math.floor((items * (bill.tipPercent ?? 0)) / 100 + 0.5 + 1e-9);
  const total = items + tip - discount;
  const whole = items * unit;
  const pays = { ...nothing };
  const lost = {};
  for (const person of people) {
    pays[person] = Math.floor((had[person] * total) / whole);
    lost[person] = (had[person] * total) % whole;
  }
  let left = total - people.reduce((sum, person) => sum + pays[person], 0);
  for (const person of [...people].sort((a, b) => lost[b] - lost[a])) {
    if (left-- <= 0) break;
    pays[person] += 1;
  }
  return pays;
}

function lcm(a, b) {
  const gcd = (x, y) => (y ? gcd(y, x % y) : x);
  return (a / gcd(a, b)) * b;
}
