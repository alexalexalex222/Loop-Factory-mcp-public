# The search screen

- The list keeps what it has while a search is on its way. That is calmer than an empty list.
- The loading sign is on for as long as we are waiting for what is in the box.
- If the server fails we show "Search is not working right now" and leave the list alone. The
  message goes away with the next search.
- An empty box, or one with only spaces, shows an empty list, no loading sign and no message.
- "Show more" does nothing while we are waiting, so pressing it twice doesn't show the same
  records twice.
