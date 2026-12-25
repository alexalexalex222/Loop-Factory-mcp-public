import { assert, checks, load } from '../check-kit.mjs';

const app = () => load('src/settings.mjs');

const file = [
  '; Our radios. Ask Grandad before changing the shed.',
  'station = Radio Nord',
  '',
  '[bath]',
  'volume=3',
  '',
  '',
  '[kitchen]',
  '# volume = 2',
  'volume   = 7      ; the neighbours hear everything above 8',
  '# alarm = 06:30',
  'station = Rock#1',
  '',
  '[shed]',
  '  volume = 11',
  '; end of the list',
  ''
].join('\n');

/** The lines that are different, as [before, after]. Only for edits that keep the number of lines. */
function changed(before, after) {
  const a = before.split('\n');
  const b = after.split('\n');
  assert.equal(b.length, a.length, 'the number of lines changed');
  return a.map((line, i) => [line, b[i]]).filter(([x, y]) => x !== y);
}

/** The lines that were added. Everything else has to be there, in the same order. */
function added(before, after) {
  const left = before.split('\n');
  const extra = after.split('\n').filter((line) => (line === left[0] ? (left.shift(), false) : true));
  assert.deepEqual(left, [], 'some lines are gone or moved');
  return extra.filter((line) => line.trim() !== '');
}

await checks({
  'turning the kitchen down changes one line and nothing else': async () => {
    const { changeSetting, readSettings } = await app();
    const after = changeSetting(file, 'kitchen', 'volume', 4);
    const lines = changed(file, after);
    assert.equal(lines.length, 1);
    assert.match(lines[0][0], /neighbours/);
    assert.deepEqual(readSettings(after), { ...readSettings(file), kitchen: { volume: '4', station: 'Rock#1' } });
  },
  'the comment behind the value stays behind the value': async () => {
    const { changeSetting } = await app();
    assert.match(changeSetting(file, 'kitchen', 'volume', 4), /^volume\s*=\s*4\s+; the neighbours hear everything above 8$/m);
  },
  'the same setting in another room is not touched': async () => {
    const { changeSetting, readSettings } = await app();
    const after = changeSetting(file, 'shed', 'volume', 0);
    assert.deepEqual(changed(file, after).map(([before]) => before), ['  volume = 11']);
    assert.equal(readSettings(after).shed.volume, '0');
    assert.equal(changed(file, changeSetting(file, '', 'station', 'Jazz')).length, 1);
    assert.equal(readSettings(changeSetting(file, '', 'station', 'Jazz')).kitchen.station, 'Rock#1');
  },
  'a new setting goes into its own room, and a switched off line stays as it was': async () => {
    const { changeSetting, readSettings } = await app();
    const after = changeSetting(file, 'kitchen', 'alarm', '07:15');
    assert.equal(added(file, after).length, 1);
    assert.deepEqual(readSettings(after), { ...readSettings(file), kitchen: { volume: '7', station: 'Rock#1', alarm: '07:15' } });
    const house = changeSetting(file, '', 'language', 'en');
    assert.equal(added(file, house).length, 1);
    assert.deepEqual(readSettings(house)[''], { station: 'Radio Nord', language: 'en' });
  },
  'a new room is added without disturbing the others, also when the last line is not finished': async () => {
    const { changeSetting, readSettings } = await app();
    for (const text of [file, '[shed]\nvolume = 11', '']) {
      const after = changeSetting(text, 'attic', 'volume', 5);
      if (text) assert.equal(added(text, after).length, 2);
      assert.deepEqual(readSettings(after), { ...readSettings(text), attic: { volume: '5' } });
    }
    const unfinished = changeSetting('[shed]\nvolume = 11', 'shed', 'station', 'Jazz');
    assert.deepEqual(readSettings(unfinished).shed, { volume: '11', station: 'Jazz' });
  },
  'when a key is there twice the change still counts, and removing it really removes it': async () => {
    const { changeSetting, removeSetting, readSettings } = await app();
    const twice = '[shed]\nvolume = 11\n; quieter since the baby\nvolume = 4\n';
    assert.equal(readSettings(changeSetting(twice, 'shed', 'volume', 6)).shed.volume, '6');
    const gone = removeSetting(twice, 'shed', 'volume');
    assert.deepEqual(readSettings(gone).shed, {});
    assert.match(gone, /quieter since the baby/);
  },
  'a file from before there were rooms can be changed and cleaned up too': async () => {
    const { changeSetting, removeSetting, readSettings } = await app();
    const old = '; since the move\nstation = Radio Nord\nkitchen.volume = 7 ; not above 8\nshed.volume = 11\n';
    const after = changeSetting(old, 'kitchen', 'volume', 4);
    assert.deepEqual(readSettings(after), { '': { station: 'Radio Nord' }, kitchen: { volume: '4' }, shed: { volume: '11' } });
    assert.ok(after.includes('; since the move') && after.includes('; not above 8'), after);
    assert.doesNotMatch(after, /=\s*7/, 'the old volume is still in the file next to the new one');
    const gone = readSettings(removeSetting(old, 'shed', 'volume'));
    assert.equal(gone.shed?.volume, undefined, 'the volume of the shed is still there');
    assert.equal(gone.kitchen.volume, '7');
  },
  'removing a setting leaves the other lines alone': async () => {
    const { removeSetting } = await app();
    const after = removeSetting(file, 'kitchen', 'station');
    assert.equal(after, file.replace('station = Rock#1\n', ''));
    assert.equal(removeSetting(file, 'kitchen', 'alarm'), file);
  },
  'a file from another kind of computer keeps its line endings': async () => {
    const { changeSetting, removeSetting, readSettings } = await app();
    const other = file.replaceAll('\n', '\r\n');
    const after = changeSetting(changeSetting(other, 'kitchen', 'volume', 4), 'bath', 'station', 'Jazz');
    for (const text of [after, removeSetting(other, 'shed', 'volume')]) {
      assert.equal(text.replaceAll('\r\n', '').search(/[\r\n]/), -1, 'the line endings are mixed now');
    }
    assert.equal(readSettings(after).kitchen.volume, '4');
    assert.deepEqual(readSettings(after).bath, { volume: '3', station: 'Jazz' });
  }
});
