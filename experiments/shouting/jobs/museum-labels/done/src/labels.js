import { century, yearText } from './years.js';

function by(maker) {
  return maker === 'unknown' ? 'someone we do not know' : maker;
}

const stories = {
  painting: (item) => [
    `${by(item.maker)} painted this in ${yearText(item.year)}.`,
    `It is ${item.material}.`
  ],
  coin: (item) => [
    `This coin is made of ${item.material}.`,
    `It is from ${yearText(item.year)}, and ${by(item.maker)} made it.`
  ],
  pot: (item) => [
    `${by(item.maker)} made this from ${item.material}.`,
    `People used it in ${century(item.year)}.`
  ],
  photo: (item) => [
    `${by(item.maker)} took this photo in ${yearText(item.year)}.`
  ],
  letter: (item) => [
    `${by(item.maker)} wrote this letter in ${yearText(item.year)}.`,
    'We found it in a house on the harbour.'
  ],
  loan: (item) => [
    `This is on loan from ${item.from} until ${item.until}.`,
    `It is made of ${item.material}, in ${yearText(item.year)},`
      + ` by ${by(item.maker)}.`
  ]
};

const capital = (text) => text[0].toUpperCase() + text.slice(1);

export function labelFor(item) {
  const story = stories[item.kind](item).map(capital).join(' ');
  return `${item.title}\n${story} Look for ${item.look}.`;
}
