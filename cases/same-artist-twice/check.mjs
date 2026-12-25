import { assert, checks, load } from '../check-kit.mjs';

const planner = () => load('src/planner.mjs');

/** Chance that can be repeated. */
function dice(seed) {
  let now = seed + 1;
  return () => { now = (now * 48271) % 2147483647; return now / 2147483647; };
}
/** 'AAB' is two songs by A and one by B. A star after a letter marks the song that opens. */
const songs = (text) => [...text.matchAll(/(\w)(\*?)/g)].map(([, artist, star], i) => ({
  title: `Song ${i}`, artist, ...(star ? { opens: true } : {})
}));
const twice = (order) => order.filter((song, i) => i > 0 && song.artist === order[i - 1].artist).length;

/** The fewest repeats that are possible, found by trying everything. */
function fewest(list) {
  const known = new Map();
  const go = (counts, last) => {
    const key = `${last}|${counts.map(([artist, n]) => artist + n)}`;
    if (!known.has(key)) {
      const ways = counts.filter(([, n]) => n > 0).map(([artist]) =>
        (artist === last ? 1 : 0) + go(counts.map(([name, n]) => [name, name === artist ? n - 1 : n]), artist));
      known.set(key, ways.length ? Math.min(...ways) : 0);
    }
    return known.get(key);
  };
  const opener = list.find((song) => song.opens);
  const counts = {};
  for (const song of list) if (song !== opener) counts[song.artist] = (counts[song.artist] ?? 0) + 1;
  return go(Object.entries(counts), opener?.artist);
}

await checks({
  'no artist twice in a row when it can be avoided': async () => {
    const { planHour } = await planner();
    for (const hour of ['AAAABBC', 'AAAAABBCD', 'AABBCCDDEE', 'AAB', 'AAAABBBB', 'AAAAAABCDEF']) {
      for (let day = 0; day < 60; day += 1) {
        const order = planHour(songs(hour), dice(day));
        assert.equal(twice(order), 0, `${hour} was played as ${order.map((song) => song.artist).join('')}`);
      }
    }
  },
  'when it cannot be avoided it happens as rarely as possible': async () => {
    const { planHour } = await planner();
    for (const hour of ['AAAAAB', 'AAAAAABC', 'AAA', 'A*AAAB', 'AAAAAAABB']) {
      for (let day = 0; day < 40; day += 1) {
        const order = planHour(songs(hour), dice(day));
        assert.equal(twice(order), fewest(songs(hour)), `${hour} was played as ${order.map((song) => song.artist).join('')}`);
      }
    }
  },
  'the sponsored song opens the hour and the rest is planned around it': async () => {
    const { planHour } = await planner();
    for (const hour of ['A*ABBC', 'AABC*CB', 'BBBA*CC', 'AAAAB*BCC']) {
      for (let day = 0; day < 60; day += 1) {
        const order = planHour(songs(hour), dice(day));
        assert.equal(order[0].opens, true);
        assert.equal(twice(order), fewest(songs(hour)), `${hour} was played as ${order.map((song) => song.artist).join('')}`);
      }
    }
  },
  'one hour does not begin with the artist who ended the last one': async () => {
    const { planDay } = await planner();
    for (let day = 0; day < 60; day += 1) {
      const hours = planDay([songs('AABBCCD'), songs('AABBCCD'), [], songs('ABCD')], dice(day));
      assert.deepEqual(hours.map((hour) => hour.length), [7, 7, 0, 4]);
      assert.equal(twice(hours.flat()), 0, hours.map((hour) => hour.map((song) => song.artist).join('')).join(' | '));
    }
  },
  'every song is played once and the list of the editors stays as it is': async () => {
    const { planHour } = await planner();
    const list = songs('AAABB*CDDD');
    const before = structuredClone(list);
    const titles = (some) => some.map((song) => song.title).sort();
    for (let day = 0; day < 20; day += 1) assert.deepEqual(titles(planHour(list, dice(day))), titles(before));
    assert.deepEqual(list, before);
    assert.deepEqual(planHour([], dice(1)), []);
  },
  'the days still sound different': async () => {
    const { planHour } = await planner();
    const days = Array.from({ length: 30 }, (_, day) => planHour(songs('AABBCCDDEEFF'), dice(day)));
    assert.ok(new Set(days.map((order) => order.map((song) => song.title).join())).size >= 20, 'the same order comes back again and again');
    assert.ok(new Set(days.map((order) => order[0].artist)).size >= 3, 'the hour always begins with the same artists');
  },
  'a night of three thousand songs is planned in a moment': async () => {
    const { planHour } = await planner();
    const night = Array.from({ length: 3000 }, (_, i) => ({ title: `Song ${i}`, artist: i % 2 ? 'The Ropes' : `Band ${i % 400}` }));
    const began = Date.now();
    const order = planHour(night, dice(3));
    assert.ok(Date.now() - began < 4000, 'it took more than four seconds');
    assert.equal(order.length, 3000);
    assert.equal(twice(order), 0);
  }
});
