import { overlap } from './nights.js';

export function assign(bookings, rooms) {
  const placed = [];
  const waiting = [];
  for (const booking of bookings.toSorted((one, other) => other.guests - one.guests)) {
    const { room, why } = choose(booking, rooms, placed);
    const [list, entry] = room ? [placed, { booking, room }] : [waiting, { booking, why }];
    list.push(entry);
  }
  return { placed, waiting };
}

function choose(booking, rooms, placed) {
  const big = rooms.filter((room) => room.beds >= booking.guests);
  if (!big.length) return { why: `We have no room for ${booking.guests} guests.` };
  const right = big.filter((room) => booking.wishes.every((wish) => room.has.includes(wish)));
  if (!right.length) return { why: `We have no room this big with ${booking.wishes.join(' and ')}.` };
  const free = right.filter((room) => isFree(room, booking, placed));
  if (!free.length) return { why: 'All the rooms that suit you are taken on those nights.' };
  return { room: free.toSorted((one, other) => one.beds - other.beds)[0] };
}

function isFree(room, booking, placed) {
  return !placed.some((other) => other.room.number === room.number && overlap(other.booking, booking));
}
