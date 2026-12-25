import test from 'node:test';
import assert from 'node:assert/strict';
import { openBook } from '../src/book.mjs';
import { pressImport } from '../src/screen.mjs';

function memoryDisk(text = null) {
  return { text, async read() { return this.text; }, async write(next) { this.text = next; } };
}

test('new people are added, people we know get their gaps filled', async () => {
  const disk = memoryDisk('[{ "name": "Ada Finch", "email": "ada@seeds.example" }]');
  const book = await openBook(disk);
  const phone = [
    { name: 'Ada', email: 'Ada@seeds.example ', phone: '555 0101' },
    { name: 'Bruno Reed', phone: '555 0102' }
  ];
  assert.equal(await pressImport(book, phone), 'Done. 1 new people, and 1 we knew already.');
  assert.deepEqual(JSON.parse(disk.text), [
    { name: 'Ada Finch', email: 'ada@seeds.example', phone: '555 0101' },
    { name: 'Bruno Reed', phone: '555 0102' }
  ]);
});

test('an entry without a name is pointed out', async () => {
  const book = await openBook(memoryDisk());
  assert.match(await pressImport(book, [{ name: 'Cleo' }, { phone: '555 0103' }]), /^Entry 2 has no name/);
});
