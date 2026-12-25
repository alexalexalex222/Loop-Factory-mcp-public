// Each trip has a state: 'on-time', 'delayed', 'cancelled', 'full',
// 'moved' or 'foot-only'. A delayed trip also says how many minutes late.
export const trips = [
  trip('Gull Island', '07:05', 'on-time', 1),
  { ...trip('North Harbour', '06:40', 'delayed', 2), late: 25 },
  trip('Gull Island', '09:30', 'full', 1),
  trip('Seal Point', '10:15', 'cancelled', 3),
  trip('North Harbour', '12:00', 'moved', 4),
  trip('Seal Point', '15:45', 'foot-only', 3)
];

export const desk = { phone: '555 0142', place: 'the desk at Pier 1' };

function trip(to, leaves, state, pier) {
  return { to, leaves, state, pier };
}
