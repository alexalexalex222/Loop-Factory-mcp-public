/**
 * What the screen next to the door of a room shows. `bookings` is what `all()` gives back.
 * `now` comes from the clock in the screen, which runs on UTC: `2026-03-02T13:20:00Z`.
 */
export function doorScreen(bookings, room, now) {
  const mine = bookings
    .filter((b) => b.room === room && !b.cancelled)
    .sort((a, b) => (a.start < b.start ? -1 : 1));
  const current = mine.find((b) => b.start <= now && now < b.end);
  const next = mine.find((b) => b.start > now);
  return {
    taken: current !== undefined,
    who: current?.who ?? null,
    next: next ? { who: next.who, start: next.start } : null
  };
}
