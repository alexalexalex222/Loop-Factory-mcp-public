import { spoken } from './clock.js';
import { desk } from './trips.js';

const help = `Call ${desk.phone} or ask at ${desk.place}.`;

const words = {
  'on-time': (trip) => [
    `leaves on time from Pier ${trip.pier}.`,
    'Please be at the pier ten minutes before.'
  ],
  delayed: (trip) => [
    `is running ${trip.late} minutes late.`,
    'Your ticket is still good. Stay near the pier.'
  ],
  cancelled: () => [
    'is cancelled today.',
    'You can take the next trip or get your money back.'
  ],
  full: () => [
    'is full.',
    'Your name can go on the waiting list for the next trip.'
  ],
  moved: (trip) => [
    `now leaves from Pier ${trip.pier}.`,
    'Follow the blue signs. It is a five minute walk.'
  ],
  'foot-only': () => [
    'takes foot passengers only.',
    'Leave your car in the free car park behind the pier.'
  ]
};

export function noticeFor(trip) {
  const name = `The ${spoken(trip.leaves)} to ${trip.to}`;
  const [what, next] = words[trip.state](trip);
  return `${name} ${what} ${next} ${help}`;
}
