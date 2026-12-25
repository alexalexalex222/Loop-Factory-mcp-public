import { assert, checks, load } from '../check-kit.mjs';

const access = () => load('src/access.mjs');
const move = () => load('src/move.mjs');

const files = [
  '/readme.txt', '/plans/bus.txt', '/plans/board/budget.txt', '/plans/board-games.txt',
  '/plans-2019/bus.txt', '/plans-2019/board/budget.txt', '/plans.txt'
];
const share = (...rows) => ({ files, access: rows.map(([person, folder, level = 'read']) => ({ person, folder, level })) });
const inPlans = files.filter((path) => path.startsWith('/plans/'));

await checks({
  'access to a folder does not open the one next door': async () => {
    const { canOpen, listFiles } = await access();
    const it = share(['tom', '/plans']);
    assert.equal(canOpen(it, 'tom', '/plans-2019/bus.txt'), false);
    assert.equal(canOpen(it, 'tom', '/plans.txt'), false);
    assert.deepEqual(listFiles(it, 'tom'), inPlans);
  },
  'the folder itself and everything deep inside it stay open': async () => {
    const { canOpen, canChange } = await access();
    const it = share(['tom', '/plans', 'write']);
    for (const path of ['/plans', '/plans/bus.txt', '/plans/board/budget.txt']) {
      assert.equal(canOpen(it, 'tom', path), true, path);
      assert.equal(canChange(it, 'tom', path), true, path);
    }
  },
  'access to the whole share still opens everything': async () => {
    const { listFiles, canOpen } = await access();
    assert.deepEqual(listFiles(share(['ana', '/']), 'ana'), files);
    assert.equal(canOpen(share(['ana', '/']), 'ana', '/'), true);
  },
  'a folder typed with a slash at the end is the same folder': async () => {
    const { listFiles } = await access();
    assert.deepEqual(listFiles(share(['tom', '/plans/']), 'tom'), inPlans);
  },
  'closing a folder does not close the one next door': async () => {
    const { listFiles } = await access();
    for (const closed of ['/plans/board', '/plans/board/']) {
      assert.deepEqual(listFiles(share(['tom', '/plans'], ['tom', closed, 'none']), 'tom'), ['/plans/bus.txt', '/plans/board-games.txt'], closed);
    }
  },
  'moving a folder leaves the one next door where it is': async () => {
    const { listFiles } = await access();
    const { moveFolder } = await move();
    const it = moveFolder(share(['tom', '/plans'], ['bea', '/plans-2019']), '/plans', '/old/plans');
    assert.deepEqual([...it.files].sort(), files.map((path) => path.replace(/^\/plans\//, '/old/plans/')).sort());
    assert.deepEqual(listFiles(it, 'bea'), ['/plans-2019/bus.txt', '/plans-2019/board/budget.txt']);
    assert.equal(listFiles(it, 'tom').length, 3);
  },
  'access moves with the folder, however it was typed': async () => {
    const { listFiles } = await access();
    const { moveFolder } = await move();
    const it = moveFolder(share(['tom', '/plans/'], ['cy', '/plans/board'], ['ana', '/']), '/plans', '/old');
    assert.deepEqual(listFiles(it, 'tom'), ['/old/bus.txt', '/old/board/budget.txt', '/old/board-games.txt']);
    assert.deepEqual(listFiles(it, 'cy'), ['/old/board/budget.txt']);
    assert.equal(listFiles(it, 'ana').length, files.length);
  }
});
