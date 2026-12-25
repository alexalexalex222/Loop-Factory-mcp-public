// `kind` is 'gas', 'leak', 'lock', 'heating', 'mould', 'pests', 'oven' or 'key'.
// `month` is the month of the request, 1 for January. `years` is how long the
// tenant has lived there. `home` lists who needs extra care: 'baby', 'over 70'.
export const requests = [
  request('Ana Reyes', '4 Mill Lane', 'heating', { month: 11 }),
  request('Bo Lund', '12 Harbour Row', 'leak', { month: 6 }),
  request('Cy Marsh', '7 Mill Lane', 'pests', { month: 7, years: 3 }),
  request('Di Voss', '9 Quarry Road', 'gas', { month: 2 }),
  request('Ed Nair', '1 Quarry Road', 'heating', { month: 7, home: ['baby'] }),
  request('Flo Hart', '30 Harbour Row', 'key', { month: 5 }),
  request('Gus Oduya', '16 Mill Lane', 'oven', { month: 5, open: false }),
  request('Hal Silva', '2 Quarry Road', 'mould', { month: 1 })
];

function request(tenant, address, kind, more) {
  return { tenant, address, kind, years: 0, home: [], open: true, ...more };
}
