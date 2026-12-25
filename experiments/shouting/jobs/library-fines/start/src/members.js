// `letters` is how many letters about late items the member had before.
// `reader` is 'adult', 'child' or 'senior'. `price` is what the item cost us.
export const members = [
  {
    name: 'Ana Reyes',
    letters: 0,
    loans: [
      { title: 'The Salt Road', kind: 'book', price: 14.5, due: '2026-04-01', reader: 'adult' },
      { title: 'Owls at Night', kind: 'film', price: 9, due: '2026-04-20', reader: 'adult' }
    ]
  },
  {
    name: 'Bo Lund',
    letters: 2,
    loans: [
      { title: 'My First Boat', kind: 'book', price: 6, due: '2026-03-20', reader: 'child' },
      { title: 'A House of Bees', kind: 'book', price: 11, due: '2026-01-05', reader: 'child' }
    ]
  },
  { name: 'Cy Marsh', letters: 0, loans: [{ title: 'Knots', kind: 'book', price: 20, due: '2026-04-02', reader: 'senior' }] }
];
