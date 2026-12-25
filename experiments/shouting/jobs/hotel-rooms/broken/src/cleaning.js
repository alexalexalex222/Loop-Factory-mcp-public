import { nightsBetween } from './nights.js';

export function cleaning(placed, day) {
  const urgent = [];
  const full = [];
  const towels = [];
  for (const { booking, room } of placed) {
    if (booking.to === day) {
      const newGuest = placed.some((other) => other.room.number === room.number && other.booking.from === day);
      if (newGuest) urgent.push({ room, work: 'full' });
      else full.push({ room, work: 'full' });
    } else if (booking.from < day && day < booking.to && nightsBetween(booking.from, day) % 3 === 0) {
      towels.push({ room, work: 'towels' });
    }
  }
  return [...urgent, ...full, ...towels];
}
