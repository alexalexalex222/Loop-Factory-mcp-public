import { formatTime, milePace, pace, predict } from './pace.js';

const DISTANCES = [
  { name: '5 km', km: 5 },
  { name: '10 km', km: 10 },
  { name: 'half marathon', km: 21.0975 },
  { name: 'marathon', km: 42.195 }
];

export function letter(run) {
  const lines = [
    `Hello ${run.name},`,
    `You finished the ${run.race} in ${formatTime(run.seconds)}.`,
    `Your pace was ${pace(run)} for each kilometre and ${milePace(run)} for each mile.`,
    'This is what we expect over other distances:'
  ];
  for (const { name, km } of DISTANCES) lines.push(`${name}: ${formatTime(predict(run, km))}`);
  if (run.km < 8) lines.push('Your run was short, so please take the marathon time with a pinch of salt.');
  lines.push(`The training group for you is ${group(run.seconds / run.km)}.`);
  return lines;
}

function group(secondsPerKm) {
  if (secondsPerKm < 270) return 'group 1';
  if (secondsPerKm < 330) return 'group 2';
  if (secondsPerKm < 390) return 'group 3';
  return 'group 4';
}
