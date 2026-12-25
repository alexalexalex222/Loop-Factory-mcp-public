export const runs = [
  run('Runner 7', 'Lake Run', 10, 3120),
  run('Runner 12', 'Lake Run', 10, 2645),
  run('Runner 7', 'Park Mile', 1.609, 431),
  run('Runner 31', 'Bridge Half', 21.0975, 7384),
  run('Runner 12', 'Winter Five', 5, 1262)
];

function run(name, race, km, seconds) {
  return { name, race, km, seconds };
}
