export const jobs = [
  {
    bike: 'normal',
    hours: 0.4,
    parts: [{ name: 'brake cable', paid: 4, count: 2 }],
    sameDay: false,
    fetchKm: 0, // 0 means the customer brings it
    member: true
  },
  {
    bike: 'electric',
    hours: 1.6,
    parts: [{ name: 'battery', paid: 240, count: 1 }, { name: 'chain', paid: 18, count: 1 }],
    sameDay: true,
    fetchKm: 7,
    member: false
  }
];
