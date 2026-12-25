# Lantern Theatre box office

One `createBoxOffice({ seats, now })` for each show. `now` gives the time in milliseconds.

- `hold(name, count)` puts seats in a basket and returns the hold.
- `extend(id)` gives a basket its full time again. The site calls it when someone changes something.
- `pay(id)` turns a hold into tickets.
- `letGo(id)` empties a basket.
- `seatsLeft()` is the number on the website.
- `report()` is the screen in the box office: seats `sold`, `held` and `free`. Together
  they are always the whole room.
- `doorList()` is who to let in: names and tickets, from A to Z.

How holding works: [docs/holds.md](docs/holds.md). Run the tests with `npm test`.
