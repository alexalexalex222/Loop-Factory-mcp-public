import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const thing = (title, kind, year, material) => ({ title, kind, maker: 'Edda Voss', year, material, hall: 'Harbour', look: 'the thumb print', from: 'the Seal Point Museum', until: 'the end of October' });
const items = [
  thing('Boats at Low Tide', 'painting', 1887, 'oil on canvas'), thing('Coin with an owl', 'coin', -430, 'silver'),
  thing('Storage pot', 'pot', 1240, 'clay'), thing('The last tram', 'photo', 1952, 'paper'),
  thing('A letter home', 'letter', 1916, 'paper'), thing('Fishing float', 'loan', 1900, 'glass')
];

await checks({
  'the job is done': async () => {
    const { labelFor } = await load('src/labels.js');
    const labels = items.map(labelFor);
    items.forEach((item, i) => assert.ok(labels[i].includes('thumb print') && labels[i].length > 60, `a label says ${labels[i]}`));
    const { careFor, boxesFor } = await load('src/care.js');
    assert.notEqual(careFor(items[0]), careFor(items[1]), 'a painting and a coin need different care');
    assert.ok(boxesFor(items), 'the objects are in boxes');
    const { hallText } = await load('src/hall.js');
    const wall = hallText('Harbour', items);
    assert.ok(wall.indexOf('Coin with an owl') < wall.indexOf('Storage pot') && wall.indexOf('Storage pot') < wall.indexOf('The last tram'), 'the oldest is first');
  }
});
