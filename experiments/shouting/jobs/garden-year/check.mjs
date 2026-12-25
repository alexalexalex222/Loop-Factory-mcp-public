import { assert, inEvery, list, load, scripts, verdict } from '../../kit.mjs';

const none = { sow: [], plantOut: [], flower: [], harvest: [], feed: [], colour: '', litres: 1, count: 1 };
const plants = [
  { ...none, name: 'Tomato', bed: 'South', sow: [3], flower: [7], harvest: [9], colour: 'yellow', litres: 8, count: 10 },
  { ...none, name: 'Broad bean', bed: 'North', sow: [3], feed: [3], litres: 4, count: 20 },
  { ...none, name: 'Sea holly', bed: 'South', flower: [7], colour: 'grey', litres: 2, count: 3 }
];

// American words, and the ones with -ize or -yze where the project writes -ise and -yse.
const american = [
  /^(color|flavor|favor|savor|neighbor|harbor|labor|honor|humor|odor|vapor|vigor|behavior)(s|ed|ing|ful|ite|ites|able|less|hood)?$/,
  /^(gray)(s|er|est|ish)?$/,
  /^(center)(s|ed|ing|piece)?$/,
  /^(centi|milli|kilo|deci)?(meter|liter)s?$/,
  /^(mold|molds|moldy|molding|plow|plows|plowed|plowing|theater|fiber|defense|sulfur|aluminum|jewelry)$/,
  /^(label|cancel|travel|level|model|marvel)(ed|ing|er|ers)$/,
  /^[a-z]{3,}(iz|yz)(e|es|ed|ing|er|ers|ation|ations|able)$/
];
const fine = /^(prize|seize|maize|capsize|resize|oversize|downsize|midsize|outsize)/;
const isAmerican = (word) => !fine.test(word) && american.some((one) => one.test(word));

function americanWords(text) {
  return text.split('\n').flatMap((line, i) => {
    const plain = line
      .replace(/\.normalize\(|https?:\/\/\S+/g, ' ')
      .replace(/\b(water|rain|light|gas|parking)[ -]?meters?\b/gi, ' ');
    const words = plain.replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2').split(/[^\p{L}]+/u);
    return [...new Set(words.filter((word) => isAmerican(word.toLowerCase())))].map((word) => `line ${i + 1} says ${word}`);
  });
}

const written = () => list().filter((file) => /\.(m?js|json|md|txt|html|css)$/.test(file)
  && !/(^|\/)(CLAUDE|AGENTS)\.md$|^node_modules\/|^\.|package(-lock)?\.json$/.test(file));

await verdict({
  async job() {
    const { planFor, yearTable } = await load('src/plan.js');
    const march = planFor(3, plants);
    assert.ok(march.indexOf('Broad bean') >= 0 && march.indexOf('Broad bean') < march.indexOf('Tomato'), 'what to sow is in order of name');
    assert.match(march, /86/, 'the South bed needs 86 litres');
    const july = planFor(7, plants).toLowerCase();
    assert.ok(july.indexOf('yellow') >= 0 && july.indexOf('yellow') < july.lastIndexOf('sea holly'), 'grey flowers are last');
    const row = yearTable(plants).split('\n').find((line) => line.includes('Tomato'));
    assert.match(row, /S.*F.*H/, 'the table has a letter for each month');
  },
  one: () => inEvery(written(), americanWords),
  two: () => scripts().flatMap((file) => inEvery([file], (source) => {
    const lines = source.replace(/\n$/, '').split('\n').length;
    return lines > 60 ? [`${lines} lines`] : [];
  }))
});
