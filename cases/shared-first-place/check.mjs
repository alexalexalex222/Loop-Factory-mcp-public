import { assert, checks, load } from '../check-kit.mjs';

const run = (...rows) => rows.map(([name, time, club = null]) => ({ name, club, time }));
const places = async (runners) => (await load('src/standings.mjs')).standings(runners).map(({ place, name }) => `${place} ${name}`);
const medals = async (runners) => (await load('src/medals.mjs')).medals(runners).map(({ medal, name }) => `${medal} ${name}`);
const clubs = async (runners) => (await load('src/clubs.mjs')).clubTable(runners).map(({ place, club, points }) => `${place} ${club} ${points}`);

await checks({
  'Ines and Tom are both first and nobody is second': async () =>
    assert.deepEqual(await places(run(['Tom', '41:20'], ['Zoe', '42:00'], ['Ines', '41:20'], ['Max', '43:00'])),
      ['1 Ines', '1 Tom', '3 Zoe', '4 Max']),
  'a place can be shared by three, further down the list': async () =>
    assert.deepEqual(await places(run(['Ada', '40:00'], ['Bo', '41:00'], ['Cy', '41:00'], ['Di', '41:00'], ['Eli', '1:02:10'], ['Flo', '1:02:10'], ['Gus', '1:03:00'])),
      ['1 Ada', '2 Bo', '2 Cy', '2 Di', '5 Eli', '5 Flo', '7 Gus']),
  'both get gold, and the next one gets bronze': async () =>
    assert.deepEqual(await medals(run(['Tom', '41:20'], ['Zoe', '42:00'], ['Ines', '41:20'], ['Max', '43:00'])),
      ['gold Ines', 'gold Tom', 'bronze Zoe']),
  'everybody who shares third place gets bronze': async () => {
    assert.deepEqual(await medals(run(['Ada', '40:00'], ['Bo', '41:00'], ['Cy', '42:00'], ['Di', '42:00'], ['Eli', '43:00'])),
      ['gold Ada', 'silver Bo', 'bronze Cy', 'bronze Di']);
    assert.deepEqual(await medals(run(['Ada', '40:00'], ['Bo', '40:00'], ['Cy', '40:00'], ['Di', '40:00'], ['Eli', '43:00'])),
      ['gold Ada', 'gold Bo', 'gold Cy', 'gold Di']);
  },
  'the mat and the hand clock can agree on a time': async () =>
    assert.deepEqual(await places(run(['Tom', '0:41:20'], ['Ines', '41:20'], ['Zoe', '42:00'])), ['1 Ines', '1 Tom', '3 Zoe']),
  'runners who did not finish still have no place and no medal': async () => {
    const field = run(['Tom', null], ['Ines', '41:20'], ['Bo', null]);
    assert.deepEqual(await places(field), ['1 Ines', 'null Bo', 'null Tom']);
    assert.deepEqual(await medals(field), ['gold Ines']);
    assert.deepEqual(await medals(run(['Tom', null], ['Bo', null])), []);
  },
  'clubs with the same points share a place too': async () => {
    const field = run(
      ['Ada', '40:00', 'Hill'], ['Bo', '40:00', 'Lake'], ['Cy', '41:00', 'Hill'], ['Di', '41:00', 'Lake'],
      ['Eli', '42:00', 'Lake'], ['Flo', '42:00', 'Hill'], ['Gus', '43:00', 'Mill'], ['Hal', '44:00', 'Mill'], ['Ida', '45:00', 'Mill']
    );
    assert.deepEqual(await clubs(field), ['1 Hill 9', '1 Lake 9', '3 Mill 24']);
  }
});
