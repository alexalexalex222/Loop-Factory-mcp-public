# Holding seats

- A hold keeps the seats for ten minutes. When the ten minutes are up the seats are free
  for anyone.
- Some people need longer to find their card. If they pay late they still get their seats, as
  long as there are enough free ones. If there are not, `pay` fails with the code `SEATS_GONE`.
  Coming back late to a basket (`extend`) works the same way.
- We never sell more seats than the room has.
- Asking for more seats than are free fails with the code `SOLD_OUT`.
- A hold that was paid for or let go can't be used again: `ALREADY_PAID` and `NO_SUCH_HOLD`.
