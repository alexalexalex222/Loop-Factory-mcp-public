// Amounts are in pence. A cost without `for` was for everybody.
export const trip = {
  people: [
    { name: 'Ada', child: false },
    { name: 'Bo', child: false },
    { name: 'Cleo', child: false },
    { name: 'Dino', child: true }
  ],
  costs: [
    { what: 'cabin', pence: 42000, paidBy: 'Ada' },
    { what: 'food', pence: 9635, paidBy: 'Bo' },
    { what: 'boat', pence: 4500, paidBy: 'Ada', for: ['Bo', 'Cleo'] },
    { what: 'swimming', pence: 1850, paidBy: 'Bo', for: ['Bo', 'Dino'] }
  ]
};
