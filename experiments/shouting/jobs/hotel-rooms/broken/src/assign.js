import { overlap } from './nights.js';

export function assign(bookings, rooms) {
  const placed = [];
  const waiting = [];
  const sortedBookings = [...bookings].sort((a, b) => b.guests - a.guests);
  const sortedRooms = [...rooms].sort((a, b) => a.beds - b.beds);

  for (const booking of sortedBookings) {
    const bigEnough = sortedRooms.filter((room) => room.beds >= booking.guests);
    if (bigEnough.length === 0) {
      waiting.push({ booking, why: `We have no room for ${booking.guests} guests.` });
      continue;
    }
    const suitable = bigEnough.filter((room) => hasWishes(room, booking.wishes));
    if (suitable.length === 0) {
      waiting.push({ booking, why: 'We cannot give you everything you asked for.' });
      continue;
    }
    const room = suitable.find((one) => isAvailable(one, booking, placed));
    if (room) {
      placed.push({ booking, room });
    } else {
      waiting.push({ booking, why: 'All suitable rooms are taken on those nights.' });
    }
  }
  return { placed, waiting };
}

function hasWishes(room, wishes) {
  return wishes.every((wish) => room.has.includes(wish));
}

function isAvailable(room, booking, placed) {
  for (const entry of placed) {
    if (entry.room.number === room.number && overlap(entry.booking, booking)) return false;
  }
  return true;
}
