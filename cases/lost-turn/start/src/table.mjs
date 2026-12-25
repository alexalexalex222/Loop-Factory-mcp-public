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
      seats.splice(seatOf(name), 1);
      if (turn >= seats.length) turn = 0;
      if (opener >= seats.length) opener = 0;
    },

    score(name, points) {
      seatOf(name);
      board.give(name, points);
    },
    scores: () => board.list()
  };
}
