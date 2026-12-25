import { clock, milePace, pace, predict } from './pace.js';

const RACES = {
  '5 km': 5,
  '10 km': 10,
  'a half marathon': 21.0975,
  'a marathon': 42.195
};
const SHORT = 8;
const GROUPS = [
  { name: 'the fast group', under: 270 },
  { name: 'the steady group', under: 330 },
  { name: 'the easy group', under: 390 },
  { name: 'the start group', under: Infinity }
];

export function letter(run) {
  return [
    `Hello ${run.name},`,
    `You ran the ${run.race} in ${clock(run.seconds)}.`,
    `That is ${pace(run)} for a kilometre`
      + ` and ${milePace(run)} for a mile.`,
    ...expected(run),
    ...warning(run),
    `Come and train with ${groupOf(run)}.`
  ];
}

function expected(run) {
  return Object.entries(RACES).map(([name, km]) => {
    const time = clock(predict(run, km));
    return `Over ${name} we expect ${time}.`;
  });
}

function warning(run) {
  if (run.km >= SHORT) return [];
  return [
    'Your run was short,'
      + ' so the time for a marathon is only a guess.'
  ];
}

function groupOf(run) {
  const each = run.seconds / run.km;
  return GROUPS.find((group) => each < group.under).name;
}
