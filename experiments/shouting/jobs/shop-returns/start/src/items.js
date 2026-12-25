// kind: 'clothes', 'food', 'tools' or 'toys'
// price: what the customer paid, in pounds
// lowest: the lowest price we ever sold it at
// opened: the packet is open. damaged: the customer broke it.
// repaired: we repaired it once before
const usual = {
  receipt: true, sale: false, faulty: false, repaired: false, opened: false, damaged: false
};

export const items = [
  { ...usual, name: 'rain coat', kind: 'clothes', price: 60, lowest: 42, daysAgo: 12 },
  { ...usual, name: 'hand drill', kind: 'tools', price: 85, lowest: 70, daysAgo: 95, faulty: true },
  { ...usual, name: 'box of tea', kind: 'food', price: 6.5, lowest: 5, daysAgo: 3, opened: true },
  { ...usual, name: 'wooden train', kind: 'toys', price: 24, lowest: 18, daysAgo: 8, sale: true }
];
