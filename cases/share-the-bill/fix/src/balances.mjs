import { shareBill } from './bill.mjs';

/**
 * Where everybody stands after a few evenings out. Above zero you get money back, below zero you owe.
 * An evening is `{ bill, people, paidBy }`. One person paid at the counter for the whole table.
 */
export function balances(evenings) {
  const stand = {};
  const add = (person, cents) => { stand[person] = (stand[person] ?? 0) + cents; };

  for (const { bill, people, paidBy } of evenings) {
    for (const [person, cents] of Object.entries(shareBill(bill, people))) {
      add(person, -cents);
      add(paidBy, cents);
    }
  }
  return stand;
}
