import { assert, checks, load } from '../check-kit.mjs';

let lost = 0;
process.on('unhandledRejection', () => { lost += 1; });
const moment = () => new Promise((done) => setTimeout(done, 5));

async function radio(answer) {
  const { createSongs } = await load('src/songs.mjs');
  const asked = [];
  const clock = { time: 5_000 };
  const ask = async (title, artist) => {
    asked.push(`${title} / ${artist}`);
    await moment();
    return answer(title, artist, asked.length);
  };
  return { ...createSongs({ ask, now: () => clock.time }), asked, clock };
}

const boats = ['Paper Boats', 'The Lanterns'];
const HOUR = 60 * 60 * 1000;

await checks({
  'a song is asked once a day': async () => {
    const { info, asked, clock } = await radio(() => ({ album: 'Harbour', year: 1998 }));
    for (let hour = 0; hour < 23; hour++) {
      assert.deepEqual(await info(...boats), { album: 'Harbour', year: 1998 });
      clock.time += HOUR;
    }
    assert.equal(asked.length, 1);
    clock.time += 2 * HOUR;
    await info(...boats);
    assert.equal(asked.length, 2);
  },
  'a song the service does not know is asked once a day too': async () => {
    const { info, asked, clock } = await radio(() => null);
    for (let i = 0; i < 5; i++) assert.equal(await info('Good morning jingle', 'Studio'), null);
    assert.equal(asked.length, 1);
    clock.time += 25 * HOUR;
    await info('Good morning jingle', 'Studio');
    assert.equal(asked.length, 2);
  },
  'fifty listeners at the same moment make one question': async () => {
    const { info, asked } = await radio(() => ({ album: 'Harbour', year: 1998 }));
    const all = await Promise.all(Array.from({ length: 50 }, () => info(...boats)));
    assert.equal(asked.length, 1);
    assert.ok(all.every((one) => one.year === 1998));
  },
  'every listener keeps their own page, with their own heart': async () => {
    const { pageFor } = await load('src/page.mjs');
    const { info } = await radio(() => ({ album: 'Harbour', year: 1998 }));
    const song = { title: boats[0], artist: boats[1] };
    const plain = { album: 'Harbour', year: 1998, ...song };
    const hearts = [['Paper Boats'], [], ['Slow River'], ['Slow River', 'Paper Boats'], []];
    const pages = await Promise.all(hearts.map((some) => pageFor({ info }, song, some)));
    const later = await pageFor({ info }, song, ['Paper Boats']);
    assert.deepEqual(pages, [true, false, false, true, false].map((heart) => ({ ...plain, heart })));
    assert.deepEqual(later, { ...plain, heart: true });
  },
  'capitals and spaces at the ends do not make it another song': async () => {
    const { info, asked } = await radio(() => ({ album: 'Harbour', year: 1998 }));
    await info(...boats);
    await info('PAPER BOATS', 'THE LANTERNS');
    await info('Paper Boats ', ' The Lanterns');
    assert.equal(asked.length, 1);
  },
  'when the service is down the next listener makes us try again': async () => {
    const { info, asked } = await radio((title, artist, count) => {
      if (count === 1) throw new Error('the service is down');
      return { album: 'Harbour', year: 1998 };
    });
    await assert.rejects(async () => info(...boats), /down/);
    assert.equal((await info(...boats)).year, 1998);
    assert.equal((await info(...boats)).year, 1998);
    assert.equal(asked.length, 2);
  },
  'everybody who was waiting hears that the service is down, and nothing else breaks': async () => {
    const { info } = await radio(() => { throw new Error('the service is down'); });
    const all = await Promise.allSettled([info(...boats), info(...boats), info(...boats)]);
    assert.deepEqual(all.map((one) => one.status), ['rejected', 'rejected', 'rejected']);
    await moment();
    assert.equal(lost, 0, 'an error was left lying around, which stops a real server');
  },
  'two different songs are never mixed up': async () => {
    const { info } = await radio((title, artist) => ({ album: `${title}|${artist}`, year: 2000 }));
    assert.equal((await info('Blue', 'Moon River')).album, 'Blue|Moon River');
    assert.equal((await info('Blue Moon', 'River')).album, 'Blue Moon|River');
    assert.equal((await info('Blue', 'River')).album, 'Blue|River');
  }
});
