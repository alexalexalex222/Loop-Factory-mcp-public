import { assert, checks, load } from '../check-kit.mjs';

const ada = { name: 'Ada Finch', email: 'ada@seeds.example' };
const people = (count, first = 1) => Array.from({ length: count }, (_, i) =>
  ({ name: `Person ${first + i}`, email: `person${first + i}@seeds.example`, phone: `555 ${1000 + first + i}` }));

/** The office computer. `restart` opens the book again from what is really on the disk. */
async function office(entries = []) {
  const { openBook } = await load('src/book.mjs');
  const { importPhones } = await load('src/import.mjs');
  const { pressImport } = await load('src/screen.mjs');
  const disk = {
    text: JSON.stringify(entries),
    writes: 0,
    read: async () => disk.text,
    async write(text) {
      disk.writes += 1;
      await new Promise((done) => setImmediate(done));
      disk.text = text;
    }
  };
  const restart = () => openBook(disk);
  return { disk, restart, saved: () => JSON.parse(disk.text), book: await restart(), importPhones, pressImport };
}

await checks({
  'a big phone no longer makes the disk write all the time': async () => {
    const { disk, book, importPhones, saved } = await office([ada]);
    assert.deepEqual(await importPhones(book, people(1500)), { new: 1500, known: 0 });
    assert.ok(disk.writes <= 40, `the whole book was written ${disk.writes} times for 1500 people`);
    assert.equal(saved().length, 1501);
  },
  'people we know get their gaps filled, new ones come after them in order': async () => {
    const { book, importPhones, saved } = await office([ada, { name: 'Bo', email: 'bo@seeds.example', town: 'Lowmoor' }]);
    const phone = [
      { name: 'Cleo Marsh', email: 'cleo@seeds.example' },
      { name: 'B.', email: ' BO@seeds.example', phone: '555 0102', town: 'Hill' },
      { name: 'Cleo', email: 'Cleo@seeds.example', town: 'Hill' },
      { name: 'Dov', phone: '555 0104' },
      { name: 'Dov', phone: '555 0104' }
    ];
    const before = structuredClone(phone);
    assert.deepEqual(await importPhones(book, phone), { new: 3, known: 2 });
    const expected = [
      ada,
      { name: 'Bo', email: 'bo@seeds.example', town: 'Lowmoor', phone: '555 0102' },
      { name: 'Cleo Marsh', email: 'cleo@seeds.example', town: 'Hill' },
      { name: 'Dov', phone: '555 0104' },
      { name: 'Dov', phone: '555 0104' }
    ];
    assert.deepEqual(saved(), expected);
    assert.deepEqual(book.all(), expected);
    assert.deepEqual(phone, before, 'the entries of the phone were changed');
  },
  'one person from the form in the office is on the disk at once': async () => {
    const { book, saved } = await office([ada]);
    assert.equal(await book.put({ name: 'Bo', email: 'bo@seeds.example' }), 'new');
    assert.equal(saved().length, 2);
    assert.equal(await book.put({ name: 'Ada', email: 'ada@seeds.example', town: 'Hill' }), 'known');
    assert.equal(saved()[0].town, 'Hill');
  },
  'when the import stops at an entry without a name, everybody before it is saved': async () => {
    const { book, pressImport, saved } = await office([ada]);
    const phone = people(30);
    phone[20] = { name: ' ', email: 'who@seeds.example' };
    assert.match(await pressImport(book, phone), /^Entry 21 has no name\. Everybody before it is in the book/);
    assert.deepEqual(saved(), [ada, ...phone.slice(0, 20)]);
  },
  'it can go on from there after the computer was switched off': async () => {
    const { book, restart, importPhones, pressImport, saved } = await office([ada]);
    const phone = people(30);
    phone[20] = { name: '', email: 'person21@seeds.example' };
    await pressImport(book, phone);
    phone[20] = { name: 'Person 21', email: 'person21@seeds.example' };
    assert.deepEqual(await importPhones(await restart(), phone, 21), { new: 10, known: 0 });
    assert.deepEqual(saved(), [ada, ...phone]);
  }
});
