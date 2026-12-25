# Booking rules

1. A room can hold one booking at a time.
2. A booking may start at the moment another one ends.
3. A cancelled booking no longer holds the room.
4. If a booking cannot be made or moved, throw an error whose `code` is `ROOM_TAKEN` and
   leave everything as it was.
5. A booking has to end after it starts. Otherwise throw an error whose `code` is `BAD_TIME`.
6. Moving a booking to a time that overlaps its own old time is fine.
7. `start` and `end` are given back exactly as the office sent them.
8. The screen at the door and the app never disagree. If the app says a room is taken right now,
   so does the door.
