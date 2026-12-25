import { assert, checks, load } from '../check-kit.mjs';

const five = ['Ana', 'Bo', 'Cy', 'Di', 'Eli'];

/** A table where `turns` turns have been played. */
async function table(turns = 0, { back = false } = {}) {
  const t = (await load('src/table.mjs')).createTable(five);
  if (back) t.reverse();
  for (let i = 0; i < turns; i += 1) t.next();
  return t;
}

await checks({
  'it stays the same turn when somebody who already played leaves': async () => {
    const t = await table(2);
    t.leave('Bo');
    assert.deepEqual([t.current(), t.next(), t.next()], ['Cy', 'Di', 'Eli']);
  },
  'it stays the same turn when somebody who is still to play leaves': async () => {
    const t = await table(2);
    t.leave('Di');
    assert.deepEqual([t.current(), t.next(), t.next()], ['Cy', 'Eli', 'Ana']);
  },
  'a player who leaves on their own turn hands it to the next one': async () => {
    const t = await table(2);
    t.leave('Cy');
    assert.deepEqual([t.current(), t.next()], ['Di', 'Eli']);
  },
  'the same goes when play runs the other way round': async () => {
    const t = await table(2, { back: true });
    assert.equal(t.current(), 'Di');
    t.leave('Di');
    assert.deepEqual([t.current(), t.next()], ['Cy', 'Bo']);
    const first = await table(0, { back: true });
    first.leave('Ana');
    assert.deepEqual([first.current(), first.next()], ['Eli', 'Di']);
  },
  'the round still ends with the player who opened it': async () => {
    const t = await table(6);
    assert.deepEqual([t.opener(), t.current(), t.round()], ['Ana', 'Bo', 2]);
    t.leave('Ana');
    assert.deepEqual([t.opener(), t.current(), t.round()], ['Bo', 'Bo', 2]);
    t.next();
    t.next();
    t.leave('Cy');
    assert.deepEqual([t.opener(), t.next(), t.round()], ['Bo', 'Eli', 2]);
    assert.deepEqual([t.next(), t.round()], ['Bo', 3]);
  },
  'when the opener leaves, the player after them opens': async () => {
    const back = await table(2, { back: true });
    back.leave('Ana');
    assert.equal(back.opener(), 'Eli');
    assert.deepEqual([back.next(), back.next(), back.round()], ['Cy', 'Bo', 1]);
    assert.deepEqual([back.next(), back.round()], ['Eli', 2]);
  },
  'a turn that comes to the opener because somebody left begins a new round': async () => {
    const t = await table(4);
    assert.deepEqual([t.current(), t.round()], ['Eli', 1]);
    t.leave('Eli');
    assert.deepEqual([t.current(), t.round()], ['Ana', 2]);
  }
});
