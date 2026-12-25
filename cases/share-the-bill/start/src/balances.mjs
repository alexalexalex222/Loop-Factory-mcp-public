import { itemsTotal } from './bill.mjs';

/**
 * Where everybody stands after a few evenings out. Above zero you get money back, below zero you owe.
 * An evening is `{ bill, people, paidBy }`. One person paid at the counter for the whole table.
 */
export function balances(evenings) {
  const stand = {};
  const add = (person, cents) => { stand[person] = (stand[person] ?? 0) + cents; };

  for (const { bill, people, paidBy } of evenings) {
    // We can't tell yet who had what, so everybody pays the same.
    const total = itemsTotal(bill);
    const each = Math.floor(total / people.length);
    const left = total % people.length;
    people.forEach((person, i) => add(person, -each - (i < left ? 1 : 0)));
    add(paidBy, total);
  }
  return stand;
}
