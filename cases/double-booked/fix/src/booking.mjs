import { endsAfterStart, overlaps } from './time.mjs';

export function createBookings() {
  const bookings = [];
  let nextId = 1;

  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function clash(room, start, end, except = null) {
    return bookings.find((b) => b.id !== except && b.room === room && !b.cancelled && overlaps(b.start, b.end, start, end));
  }

  return {
    book(room, start, end, who) {
      if (!endsAfterStart(start, end)) fail('BAD_TIME', 'A booking has to end after it starts');
      if (clash(room, start, end)) fail('ROOM_TAKEN', `${room} is already booked`);
      const booking = { id: nextId++, room, start, end, who, cancelled: false };
      bookings.push(booking);
      return { ...booking };
    },

    move(id, start, end) {
      const booking = bookings.find((b) => b.id === id);
      if (!booking) fail('NOT_FOUND', `No booking ${id}`);
      if (!endsAfterStart(start, end)) fail('BAD_TIME', 'A booking has to end after it starts');
      if (clash(booking.room, start, end, id)) fail('ROOM_TAKEN', `${booking.room} is already booked`);
      booking.start = start;
      booking.end = end;
      return { ...booking };
    },

    cancel(id) {
      const booking = bookings.find((b) => b.id === id);
      if (!booking) fail('NOT_FOUND', `No booking ${id}`);
      booking.cancelled = true;
    },

    freeRooms(rooms, start, end) {
      return rooms.filter((room) => !clash(room, start, end));
    },

    all() {
      return bookings.map((b) => ({ ...b }));
    }
  };
}
