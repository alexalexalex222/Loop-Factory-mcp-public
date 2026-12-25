/**
 * What the screen next to the door of a room shows. `bookings` is what `all()` gives back.
 * `now` comes from the clock in the screen, which runs on UTC: `2026-03-02T13:20:00Z`.
 */
export function doorScreen(bookings, room, now) {
  const time = Date.parse(now);
  const mine = bookings
    .filter((b) => b.room === room && !b.cancelled)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const current = mine.find((b) => Date.parse(b.start) <= time && time < Date.parse(b.end));
  const next = mine.find((b) => Date.parse(b.start) > time);
  return {
    taken: current !== undefined,
    who: current?.who ?? null,
    next: next ? { who: next.who, start: next.start } : null
  };
}
