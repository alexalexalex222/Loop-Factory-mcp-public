import { assert, checks, load } from '../check-kit.mjs';

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** A disk that takes its time, the way a real one does. While it writes, the file is half there. */
function slowDisk(notes = []) {
  const disk = {
    text: JSON.stringify(notes),
    refuse: 0,
    turn: 0,
    async read() {
      await wait(disk.turn++ % 3);
      return disk.text;
    },
    async write(_, text) {
      await wait(1);
      if (disk.refuse > 0) { disk.refuse -= 1; throw new Error('the disk is full'); }
      disk.text = text.slice(0, text.length / 2);
      await wait(3);
      disk.text = text;
    },
    notes: () => JSON.parse(disk.text)
  };
  return disk;
}

async function app(notes) {
  const disk = slowDisk(notes);
  const { handle } = (await load('src/app.mjs')).createApp({ disk });
  const add = (text) => handle({ method: 'POST', path: '/notes', body: { hive: 'Lime', text } });
  return { disk, handle, add };
}
const three = [{ id: 1, hive: 'Lime', text: 'one' }, { id: 2, hive: 'Oak', text: 'two' }, { id: 3, hive: 'Elm', text: 'three' }];

await checks({
  'twenty notes at the same moment are all there': async () => {
    const { disk, add } = await app();
    const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => add(`note ${i}`)));
    assert.deepEqual(answers.map((one) => one.status), Array(20).fill(201));
    assert.deepEqual(disk.notes().map((note) => note.text).sort(), answers.map((one) => one.body.text).sort());
    assert.equal(disk.notes().length, 20);
  },
  'each of them has its own number': async () => {
    const { disk, add } = await app(three);
    const answers = await Promise.all([add('a'), add('b'), add('c')]);
    assert.equal(new Set(disk.notes().map((note) => note.id)).size, 6);
    for (const { body } of answers) assert.equal(disk.notes().find((note) => note.id === body.id)?.text, body.text);
  },
  'adding, changing and removing at the same moment do not undo each other': async () => {
    const { disk, handle, add } = await app(three);
    await Promise.all([
      handle({ method: 'PUT', path: '/notes/1', body: { text: 'one, corrected' } }),
      add('four'),
      handle({ method: 'DELETE', path: '/notes/2' }),
      handle({ method: 'PUT', path: '/notes/3', body: { text: 'three, corrected' } })
    ]);
    assert.deepEqual(disk.notes().map((note) => note.text).sort(), ['four', 'one, corrected', 'three, corrected']);
  },
  'whoever opens the list while a note is being saved gets a proper list': async () => {
    const { handle, add } = await app(three);
    const saving = add('four');
    const seen = [];
    for (let i = 0; i < 10; i++) { seen.push(handle({ path: '/notes' })); await wait(1); }
    for (const answer of await Promise.all(seen)) {
      assert.equal(answer.status, 200);
      assert.ok(answer.body.length === 3 || answer.body.length === 4);
    }
    assert.equal((await saving).status, 201);
  },
  'when the disk refuses once, that person hears it and the others are not held up': async () => {
    const { disk, handle, add } = await app(three);
    disk.refuse = 1;
    const answers = await Promise.all([add('a'), add('b'), handle({ method: 'DELETE', path: '/notes/99' }), add('c')]);
    assert.deepEqual(answers.map((one) => one.status).sort(), [201, 201, 404, 500]);
    assert.equal(disk.notes().length, 5);
    assert.equal((await add('d')).status, 201);
    assert.equal(disk.notes().length, 6);
  },
  'a correction made by hand in the file is seen and kept': async () => {
    const { disk, handle, add } = await app(three);
    await add('four');
    disk.text = disk.text.replace('"two"', '"two, says Rosa"');
    assert.equal((await handle({ path: '/notes' })).body[1].text, 'two, says Rosa');
    await add('five');
    assert.deepEqual(disk.notes().map((note) => note.text), ['one', 'two, says Rosa', 'three', 'four', 'five']);
  }
});
