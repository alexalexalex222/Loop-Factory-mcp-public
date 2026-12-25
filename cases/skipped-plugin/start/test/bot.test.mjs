import test from 'node:test';
import assert from 'node:assert/strict';
import { createBot } from '../src/bot.mjs';
import { greeter } from '../src/plugins/greeter.mjs';
import { wordCounter } from '../src/plugins/word-counter.mjs';

test('counts words', async () => {
  const bot = createBot();
  bot.add(wordCounter());
  await bot.message({ from: 'Ida', text: 'Good evening all' });
  assert.deepEqual(await bot.message({ from: 'Ida', text: '!words' }), ['4 words so far']);
});

test('greets only once', async () => {
  const bot = createBot();
  bot.add(greeter());
  assert.equal((await bot.message({ from: 'Ida', text: 'hi' })).length, 1);
  assert.equal((await bot.message({ from: 'Bo', text: 'hi' })).length, 0);
});

test('a plugin that throws does not stop the others', async () => {
  const bot = createBot();
  bot.add({ name: 'broken', onMessage() { throw new Error('dropped a stitch'); } });
  bot.add({ name: 'echo', onMessage: (message) => message.text });
  assert.deepEqual(await bot.message({ from: 'Ida', text: 'hi' }), ['hi']);
  assert.equal(bot.problems[0].plugin, 'broken');
});
