import { nightsBetween } from './nights.js';

const TOWELS_EVERY = 3;

export function cleaning(placed, day) {
  const arriving = new Set(placed.filter(({ booking }) => booking.from === day).map(({ room }) => room.number));
  const order = ({ room, work }) => (work === 'towels' ? 2 : arriving.has(room.number) ? 0 : 1);
  return placed
    .map(({ booking, room }) => ({ room, work: workFor(booking, day) }))
    .filter(({ work }) => work)
    .sort((one, other) => order(one) - order(other));
}

function workFor(booking, day) {
  if (booking.to === day) return 'full';
  const nights = nightsBetween(booking.from, day);
  const staying = nights > 0 && day < booking.to;
  return staying && nights % TOWELS_EVERY === 0 ? 'towels' : '';
}
