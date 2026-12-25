import test from 'node:test';
import assert from 'node:assert/strict';
import { openSettings, saveSettings } from '../src/settings.mjs';
import { makeCode, useCode } from '../src/codes.mjs';
import { windowOpen } from '../src/windows.mjs';

test('the first version still opens', () => {
  const settings = openSettings('{ "temperature": 24, "night": 10 }');
  assert.equal(windowOpen(settings, 'tomatoes', 25), true);
  assert.equal(windowOpen(settings, 'tomatoes', 24), false);
  assert.equal(settings.night, 10);
});

test('a bed can differ from the house', () => {
  const settings = openSettings('{ "version": 2, "limit": 24, "beds": { "melons": 30 } }');
  assert.equal(windowOpen(settings, 'melons', 28), false);
  assert.equal(windowOpen(settings, 'tomatoes', 28), true);
});

test('saved settings are the same when they are opened again', () => {
  const settings = openSettings('{ "temperature": 24 }');
  assert.deepEqual(openSettings(saveSettings(settings)), settings);
});

test('a code copies the settings of the house', () => {
  const code = makeCode({ ...openSettings(), night: 15 });
  assert.equal(useCode(openSettings(), code).night, 15);
});
