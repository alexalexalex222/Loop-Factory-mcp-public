# Room booking

Small library behind the office room screens.

- `book(room, start, end, who)` adds a booking and returns it.
- `move(id, start, end)` moves a booking to a new time and returns it.
- `cancel(id)` cancels a booking.
- `freeRooms(rooms, start, end)` lists the rooms that are free for the whole time.

`doorScreen(bookings, room, now)` in `src/door.mjs` is what the little screen next to each door shows.

Times are ISO 8601 text with an offset, such as `2026-03-02T14:00:00+01:00`. Every
office sends its own local offset. The rules are in [docs/rules.md](docs/rules.md).

Run the tests with `npm test`.
