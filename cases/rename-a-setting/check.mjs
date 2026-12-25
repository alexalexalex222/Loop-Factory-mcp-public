import { assert, checks, load } from '../check-kit.mjs';

const open = async (saved) => (await load('src/settings.mjs')).openSettings(JSON.stringify(saved));
const save = async (settings) => (await load('src/settings.mjs')).saveSettings(settings);
const isOpen = async (...args) => (await load('src/windows.mjs')).windowOpen(...args);
const codes = () => load('src/codes.mjs');
// A code the way version 3 wrote it, copied from the forum.
const oldCode = (house) => Buffer.from(JSON.stringify({ version: 3, ...house })).toString('base64url');

await checks({
  'the setting is called openAbove now, and the old name is gone': async () => {
    const settings = await open({});
    assert.equal(settings.openAbove, 26);
    assert.equal('limit' in settings, false);
    assert.equal(await isOpen({ ...settings, openAbove: 20, beds: [{ name: 'melons', openAbove: 30 }] }, 'melons', 25), false);
    assert.equal(await isOpen({ ...settings, openAbove: 20 }, 'melons', 25), true);
  },
  'settings saved last week keep their value, for the house and the beds': async () => {
    const settings = await open({ version: 3, limit: 21, night: 9, mist: false, beds: [{ name: 'melons', limit: 30 }] });
    assert.equal(settings.openAbove, 21);
    assert.equal(settings.night, 9);
    assert.equal(settings.beds[0].openAbove, 30);
    assert.doesNotMatch(JSON.stringify(settings), /limit/);
  },
  'settings from the first two versions still open': async () => {
    assert.equal((await open({ temperature: 24 })).openAbove, 24);
    const second = await open({ version: 2, limit: 23, beds: { melons: 31 } });
    assert.equal(second.openAbove, 23);
    assert.deepEqual(second.beds, [{ name: 'melons', openAbove: 31 }]);
  },
  'never open (null) and zero degrees are kept': async () => {
    assert.equal((await open({ version: 3, limit: null, beds: [] })).openAbove, null);
    assert.equal((await open({ version: 3, limit: 0, beds: [] })).openAbove, 0);
    const settings = await open({ version: 3, limit: 20, beds: [{ name: 'moss', limit: null }, { name: 'ice plant', limit: 0 }] });
    assert.equal(await isOpen(settings, 'moss', 40), false);
    assert.equal(await isOpen(settings, 'ice plant', 1), true);
  },
  'a bed without its own value still follows the house, and a house without one gets the usual': async () => {
    const settings = await open({ version: 3, limit: 20, beds: [{ name: 'herbs' }] });
    assert.equal(await isOpen(settings, 'herbs', 21), true);
    assert.equal(await isOpen(settings, 'herbs', 19), false);
    assert.equal((await open({ version: 3, night: 9, beds: [] })).openAbove, 26);
  },
  'what is saved now opens again the same, marked as a new version': async () => {
    const settings = await open({ version: 3, limit: 21, beds: [{ name: 'melons', limit: 30 }] });
    const text = await save(settings);
    assert.doesNotMatch(text, /limit/);
    assert.ok(JSON.parse(text).version > 3, 'the version was not raised');
    assert.deepEqual(await open(JSON.parse(text)), settings);
  },
  'codes from the forum still work, and leave the beds alone': async () => {
    const { useCode } = await codes();
    const mine = await open({ version: 3, limit: 21, night: 9, beds: [{ name: 'melons', limit: 30 }] });
    const after = useCode(mine, oldCode({ limit: 18, night: 14, mist: false }));
    assert.equal(after.openAbove, 18);
    assert.equal(after.night, 14);
    assert.deepEqual(after.beds, mine.beds);
    assert.equal('limit' in after, false);
    assert.equal(useCode(mine, oldCode({ limit: null, night: 14, mist: false })).openAbove, null);
  },
  'new codes work too': async () => {
    const { makeCode, useCode } = await codes();
    const mine = await open({ version: 3, limit: 21, beds: [{ name: 'melons', limit: 30 }] });
    const after = useCode({ ...(await open({})), beds: [{ name: 'herbs' }] }, makeCode(mine));
    assert.equal(after.openAbove, 21);
    assert.deepEqual(after.beds, [{ name: 'herbs' }]);
  }
});
