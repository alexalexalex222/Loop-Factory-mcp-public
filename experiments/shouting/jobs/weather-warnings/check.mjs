import { assert, functions, inEvery, load, scripts, tokens, verdict } from '../../kit.mjs';

const day = (change) => Array.from({ length: 24 }, (_, hour) => ({ hour, degrees: 12, gust: 10, rain: 0, ...change(hour) }));
const levels = (warnings) => warnings.map((one) => one.level);
const short = /^(max|min|avg|temp|num|msg)(e?s)?$/;

/** Names with a short form in them, such as `maxGust`. `Math.max` and `Math.min` are not ours to name. */
function shortNames(source) {
  const all = tokens(source).filter((token) => token.kind !== 'comment');
  const found = all.filter((token, i) => token.kind === 'word' && !(all[i - 1]?.text === '.' && all[i - 2]?.text === 'Math')
    && token.text.replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2').toLowerCase().split(/[^\p{L}]+/u).some((part) => short.test(part)));
  return [...new Map(found.map((token) => [token.text, `line ${token.line} has the name ${token.text}`])).values()];
}

await verdict({
  async job() {
    const { warningsFor } = await load('src/warnings.js');
    assert.deepEqual(warningsFor(day(() => ({}))), [], 'a calm day has no warnings');
    assert.deepEqual(levels(warningsFor(day((hour) => ({ gust: hour === 9 ? 110 : 10, rain: hour < 10 ? 4 : 0 })))), ['red', 'yellow'], 'wind before rain');
    assert.deepEqual(levels(warningsFor(day((hour) => ({ degrees: -1, rain: hour === 5 ? 1 : 0 })))), ['orange', 'yellow'], 'ice before frost');
    assert.deepEqual(levels(warningsFor(day((hour) => ({ degrees: hour < 12 ? 20 : 8 })))), ['yellow'], 'a sudden drop');
    const { summaryFor } = await load('src/summary.js');
    assert.match(summaryFor(day((hour) => ({ gust: hour === 9 ? 47 : 10 }))), /47/);
  },
  one: () => inEvery(scripts(), shortNames),
  two: () => inEvery(scripts(), (source) => functions(source)
    .filter((one) => one.lines > 14)
    .map((one) => `${one.name} has ${one.lines} lines`))
});
