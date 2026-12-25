import { assert, checks, load } from '../check-kit.mjs';

const makeBot = async () => (await load('src/bot.mjs')).createBot();
const say = (bot, text) => bot.message({ from: 'Ida', text });
const echo = (name, heard = []) => ({
  name,
  heard,
  onMessage(message) { heard.push(message.text); return `${name}: ${message.text}`; }
});

await checks({
  'the word counter counts the message the greeter said hello to': async () => {
    const { greeter } = await load('src/plugins/greeter.mjs');
    const { wordCounter } = await load('src/plugins/word-counter.mjs');
    const bot = await makeBot();
    bot.add(greeter());
    bot.add(wordCounter());
    assert.deepEqual(await say(bot, 'good evening all'), ['Hello Ida, nice to see you!']);
    assert.deepEqual(await say(bot, '!words'), ['4 words so far']);
  },
  'nobody is skipped, whoever leaves': async () => {
    const bot = await makeBot();
    const last = echo('last');
    bot.add(echo('first'));
    bot.add({ name: 'one', onMessage(_, b) { b.remove('one'); } });
    bot.add({ name: 'two', onMessage(_, b) { b.remove('first'); b.remove('two'); } });
    bot.add(last);
    assert.deepEqual(await say(bot, 'a'), ['first: a', 'last: a']);
    assert.deepEqual(await say(bot, 'b'), ['last: b']);
  },
  'a plugin that was just removed does not get the message any more': async () => {
    const bot = await makeBot();
    const quiz = echo('quiz');
    bot.add({ name: 'boss', async onMessage(message, b) { if (message.text === 'stop') b.remove('quiz'); } });
    bot.add(quiz);
    bot.add(echo('last'));
    await say(bot, 'hi');
    assert.deepEqual(await say(bot, 'stop'), ['last: stop']);
    assert.deepEqual(quiz.heard, ['hi']);
  },
  'a plugin that is added starts with the next message': async () => {
    const bot = await makeBot();
    const late = echo('late');
    bot.add({ name: 'door', onMessage(message, b) { if (message.text === 'come in') b.add(late); } });
    bot.add(echo('last'));
    assert.deepEqual(await say(bot, 'come in'), ['last: come in']);
    assert.deepEqual(await say(bot, 'hi'), ['last: hi', 'late: hi']);
  },
  'a plugin that is replaced is quiet at once, and the new one takes its place': async () => {
    const bot = await makeBot();
    const old = echo('quiz');
    bot.add({ name: 'boss', onMessage(message, b) { if (message.text === 'swap') b.add({ name: 'quiz', onMessage: (m) => `new quiz: ${m.text}` }); } });
    bot.add(old);
    bot.add(echo('last'));
    await say(bot, 'swap');
    assert.deepEqual(old.heard, []);
    assert.deepEqual(await say(bot, 'hi'), ['new quiz: hi', 'last: hi']);
  },
  'at the end of the evening everybody hears good night, unless they left': async () => {
    const bot = await makeBot();
    const heard = [];
    const sleeper = (name, also) => ({ name, onGoodNight(b) { heard.push(name); b.remove(name); if (also) b.remove(also); } });
    for (const plugin of [sleeper('a'), sleeper('b', 'c'), sleeper('c'), sleeper('d')]) bot.add(plugin);
    await bot.goodNight();
    assert.deepEqual(heard, ['a', 'b', 'd']);
  },
  'one that throws on its way out does not stop the others': async () => {
    const bot = await makeBot();
    bot.add({ name: 'broken', onMessage(_, b) { b.remove('broken'); throw new Error('dropped a stitch'); } });
    bot.add(echo('last'));
    assert.deepEqual(await say(bot, 'hi'), ['last: hi']);
    assert.equal(bot.problems.length, 1);
    assert.equal(bot.problems[0].plugin, 'broken');
  }
});
