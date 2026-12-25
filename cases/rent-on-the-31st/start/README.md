# Reminders

Reminders that come back: rent every month, bins every week, a birthday every year.

A reminder is a plain object with at least `title`, `due` (the next date), `every` (`'day'`,
`'week'`, `'month'` or `'year'`) and `step` (2 with `'week'` means every second week).
Functions return a new reminder and leave the one they were given alone.

- `create({ title, date, every, step })` makes a reminder.
- `done(reminder)` ticks it off. What comes back is due the next time.
- `upcoming(reminder, count)` lists the next dates, the one that is due now first.
- `reschedule(reminder, date)` is for when somebody picks another date in the calendar. The
  reminder goes on from there.
- `toFile(reminders)` and `fromFile(text)` are what the app stores on the phone. The app
  stores the list after every change and reads it again when it opens. More in
  [docs/saved-file.md](docs/saved-file.md).

Run the tests with `npm test`.
