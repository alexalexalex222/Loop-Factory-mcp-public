import { createScores } from './scores.mjs';

export function createTable(names) {
  const seats = [...names];
  const board = createScores(names);
  let turn = 0;
  let opener = 0;
  let direction = 1;
  let round = 1;

  const after = (seat) => (seat + direction + seats.length) % seats.length;

  function seatOf(name) {
    const seat = seats.indexOf(name);
    if (seat === -1) throw new Error(`${name} is not at the table`);
    return seat;
  }

  function pass() {
    turn = after(turn);
    if (turn === opener) round += 1;
  }

  return {
    current: () => seats[turn],
    opener: () => seats[opener],
    round: () => round,
    players: () => [...seats],

    next() {
      pass();
      return seats[turn];
    },

    skip() {
      pass();
      pass();
      return seats[turn];
    },

    reverse() {
      direction = -direction;
    },

    join(name) {
      if (seats.includes(name)) throw new Error(`${name} is already at the table`);
      seats.push(name);
      board.add(name);
    },

    leave(name) {
      const gone = seatOf(name);
      if (seats.length > 1) {
        if (gone === opener) {
          // Move the opener first. If the turn then passes to them, that is not a new round.
          opener = after(opener);
          if (gone === turn) turn = opener;
        } else if (gone === turn) {
          pass();
        }
      }
      seats.splice(gone, 1);
      if (turn > gone) turn -= 1;
      if (opener > gone) opener -= 1;
    },

    score(name, points) {
      seatOf(name);
      board.give(name, points);
    },
    scores: () => board.list()
  };
}
