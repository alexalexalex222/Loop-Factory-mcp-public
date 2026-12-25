# Hotel rooms

Rooms and bookings of a small hotel. Run the tests with `npm test`.

| Function | File | What it does |
| --- | --- | --- |
| `overlap` | `src/nights.js` | says whether two stays share a night |
| `nightsBetween` | `src/nights.js` | counts the nights from one day to another |
| `asDay` | `src/nights.js` | turns a date into the number of a day |
| `assign` | `src/assign.js` | gives every booking a room, or a reason to wait |
| `choose` | `src/assign.js` | finds the smallest room for one booking |
| `isFree` | `src/assign.js` | says whether nobody else has the room on those nights |
| `cleaning` | `src/cleaning.js` | lists the rooms to clean on a day |
| `order` | `src/cleaning.js` | puts rooms with a new guest first and towels last |
| `workFor` | `src/cleaning.js` | says what one stay needs that morning |

`src/rooms.js` has our rooms, and `src/bookings.js` has a few bookings.
