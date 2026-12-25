import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const nameOf = (one) => (typeof one === 'string' ? one : one.name);

await checks({
  'the job is done': async () => {
    const { menu } = await load('src/menu.js');
    assert.deepEqual([menu('summer').length, menu('winter').length], [10, 9]);
    const { board } = await load('src/board.js');
    const lines = [board('summer')].flat().join('\n').split('\n');
    const at = (name) => lines.findIndex((line) => line.toLowerCase().includes(name));
    assert.ok(at('vanilla') > 0 && at('vanilla') < at('coffee') && at('coffee') < at('strawberry'), 'favourites first, then the others by name');
    const { safe } = await load('src/allergies.js');
    assert.deepEqual([...safe('winter', ['milk', 'nuts'])].map(nameOf), ['lemon']);
  }
});
