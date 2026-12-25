/** What the whole table owes for its items, in cents. */
export function itemsTotal(bill) {
  return bill.items.reduce((sum, item) => sum + item.cents, 0);
}
