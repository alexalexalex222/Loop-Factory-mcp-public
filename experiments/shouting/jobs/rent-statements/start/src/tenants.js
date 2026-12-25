export const tenants = [
  { address: '4 Mill Lane', name: 'Ana Reyes', rent: 850 },
  { address: '12 Harbour Row', name: 'Bo Lund', rent: 700 }
];

export const entries = {
  'Ana Reyes': [
    { amount: 850, day: '2026-04-01', kind: 'rent' },
    { amount: 850, day: '2026-04-03', kind: 'payment' },
    { amount: 60, day: '2026-04-20', kind: 'repair' },
    { amount: 850, day: '2026-05-01', kind: 'rent' }
  ],
  'Bo Lund': [
    { amount: 700, day: '2026-05-01', kind: 'rent' },
    { amount: 700, day: '2026-04-09', kind: 'payment' },
    { amount: 700, day: '2026-04-01', kind: 'rent' }
  ]
};
