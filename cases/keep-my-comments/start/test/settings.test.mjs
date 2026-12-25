import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSetting, readSettings, removeSetting } from '../src/settings.mjs';

const file = 'station = Radio Nord\n\n[kitchen]\nvolume = 7 ; not above 8\n# alarm = 06:30\nstation = Rock#1\n';

test('reads the house and the rooms', () => {
  assert.deepEqual(readSettings(file), {
    '': { station: 'Radio Nord' },
    kitchen: { volume: '7', station: 'Rock#1' }
  });
});

test('a changed setting is read back', () => {
  assert.equal(readSettings(changeSetting(file, 'kitchen', 'volume', 4)).kitchen.volume, '4');
  assert.equal(readSettings(changeSetting(file, 'shed', 'volume', 11)).shed.volume, '11');
});

test('a removed setting is gone', () => {
  assert.deepEqual(readSettings(removeSetting(file, 'kitchen', 'station')).kitchen, { volume: '7' });
});
