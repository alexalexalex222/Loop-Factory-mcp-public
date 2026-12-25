# Noodle bar opening hours

What our website knows about when we are open. Every function takes the place, the date
(`2026-07-04`) and the time (`01:10`) as they are at the bar.

- `isOpen(place, date, time)`: are we open?
- `sign(place, date, time)`: the words on the website, `Open until 23:00` or
  `Closed. Opens Friday at 17:00`.
- `takesOrders(place, date, time)`: can people still order food?

How we write down hours: [docs/hours.md](docs/hours.md). `npm test` runs the tests.
