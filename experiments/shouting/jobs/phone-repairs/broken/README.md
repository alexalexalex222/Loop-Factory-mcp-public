# Phone repairs

The tickets of a repair shop. `src/tickets.js` has a few of them and says what each field means.
Run the tests with `npm test`.

| Function | File | What it does |
| --- | --- | --- |
| `hoursFor` | `src/faults.js` | hours a repair takes, or nothing when we do not know the fault |
| `spoken` | `src/days.js` | writes a date the way we say it, such as Monday 9 March |
| `isOpen` | `src/days.js` | says whether we work on a date |
| `queue` | `src/queue.js` | puts the waiting tickets in order |
| `readyOn` | `src/ready.js` | the date a ticket is done |
| `answer` | `src/answer.js` | the text for the customer |
