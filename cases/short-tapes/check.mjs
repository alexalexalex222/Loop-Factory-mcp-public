import { assert, checks, load, read } from '../check-kit.mjs';

const shelf = [
  { number: 40, title: 'Bees in May', speaker: 'Rosa Lund', minutes: 4 },
  { number: 7, title: 'Tide times', speaker: 'Anna Holm', minutes: 2 },
  { number: 100, title: 'Harvest fair', speaker: 'Anna Holm', minutes: 41 },
  { number: 21, title: 'Unmarked box', speaker: 'unknown', minutes: null },
  { number: 3, title: 'Station jingle', speaker: 'The choir', minutes: 0 },
  { number: 12, title: 'Knots', speaker: 'Rosa Lund', minutes: 5 },
  { number: 9, title: 'Weather rhyme', speaker: 'The choir', minutes: 3 }
];

async function type(args, tapes = structuredClone(shelf)) {
  const { run } = await load('src/run.mjs');
  const out = [];
  const err = [];
  const code = run(args, { tapes, print: (line) => out.push(String(line)), complain: (line) => err.push(String(line)) });
  return { code, out, err, tapes };
}
const titles = (out) => out.map((line) => shelf.find((tape) => line.includes(tape.title))?.title ?? line);

await checks({
  'it lists the tapes under so many minutes, in the order of the shelf': async () => {
    const { code, out } = await type(['short', '--under', '5']);
    assert.deepEqual(titles(out), ['Station jingle', 'Tide times', 'Weather rhyme', 'Bees in May']);
    assert.equal(code, 0);
    assert.deepEqual(titles((await type(['short', '--under=3'])).out), ['Station jingle', 'Tide times']);
  },
  'without --under it is 3': async () =>
    assert.deepEqual(titles((await type(['short'])).out), ['Station jingle', 'Tide times']),
  'a tape nobody has listened to yet is not called short': async () => {
    const { out } = await type(['short', '--under', '60']);
    assert.ok(!titles(out).includes('Unmarked box'));
    assert.equal(out.length, 6);
  },
  'short tapes from the old catalogue are found as well': async () => {
    const old = [
      { number: 41, title: 'The big storm', speaker: 'Anna Holm', length: '52:10' },
      { number: 38, title: 'Ferry timetable', speaker: 'Rosa Lund', length: '2:45' },
      { number: 39, title: 'Village anthem', speaker: 'The choir', length: '0:50' },
      { number: 40, title: 'Bread recipe', speaker: 'Rosa Lund', length: '10:05' }
    ];
    const named = (out) => out.map((line) => old.find((tape) => line.includes(tape.title))?.number ?? line);
    assert.deepEqual(named((await type(['short'], old)).out), [38, 39]);
    assert.deepEqual(named((await type(['short', '--under', '11'], old)).out), [38, 39, 40]);
    assert.deepEqual(JSON.parse((await type(['short', '--json'], old)).out.join('\n')), [old[1], old[2]]);
  },
  '--json gives the whole tapes and nothing else': async () => {
    const { code, out } = await type(['short', '--under', '3', '--json']);
    assert.equal(code, 0);
    assert.deepEqual(JSON.parse(out.join('\n')), [shelf[4], shelf[1]]);
    assert.deepEqual(JSON.parse((await type(['short', '--json'], [shelf[2]])).out.join('\n')), []);
  },
  'finding nothing is not a mistake': async () => {
    const { code, out, err } = await type(['short'], [shelf[2], shelf[3]]);
    assert.deepEqual({ code, out, err }, { code: 0, out: ['No tapes.'], err: [] });
  },
  'a number that is missing or makes no sense is refused': async () => {
    for (const args of [['short', '--under'], ['short', '--under', 'five'], ['short', '--under=']]) {
      const { code, out, err } = await type(args);
      assert.equal(code, 2, `tapes ${args.join(' ')} gave exit code ${code}`);
      assert.deepEqual(out, []);
      assert.equal(err.length, 1);
    }
  },
  'the list of tapes it was given is left as it was': async () =>
    assert.deepEqual((await type(['short', '--under', '5'])).tapes, shelf),
  'help and the readme know the command': async () => {
    assert.ok((await type(['help'])).out.some((line) => /\bshort\b/.test(line)), 'help');
    assert.match(read('README.md'), /tapes short/);
  }
});
