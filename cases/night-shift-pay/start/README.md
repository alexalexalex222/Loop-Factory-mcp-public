# Shift pay

Works out what people at our clinics are paid. We have clinics in Berlin, New York and Sydney.

A shift looks like this:

```js
{ from: '2026-02-10T22:00', to: '2026-02-11T06:00', zone: 'Europe/Berlin', breakMinutes: 30 }
```

`from` and `to` are what the clock on the wall of that clinic said. `zone` says which clinic's clock.

- `shiftFromCard(stampIn, stampOut, zone, breakMinutes)` makes a shift from the two stamps on a
  time card.
- `payFor(shift, centsPerHour)` returns `{ minutes, nightMinutes, cents }`.
- `enoughRest(before, after)` says whether someone had enough time off between two shifts.

The rules are in [docs/pay.md](docs/pay.md). Run the tests with `npm test`.
