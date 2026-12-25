import { yearText } from './years.js';

export function labelFor(item) {
  const maker = item.maker === 'unknown' ? 'an unknown maker' : item.maker;
  switch (item.kind) {
    case 'painting':
      return `${item.title}. ${maker} painted this in ${yearText(item.year)}. It is ${item.material}. Look closely at ${item.look}.`;
    case 'coin':
      return `${item.title}. This coin was made by ${maker} in ${yearText(item.year)}. Look closely at ${item.look}.`;
    case 'pot':
      return `${item.title}. This pot was made of ${item.material} by ${maker} around ${yearText(item.year)}. Look closely at ${item.look}.`;
    case 'photo':
      return `${item.title}. ${maker} took this photo in ${yearText(item.year)}. Look closely at ${item.look}.`;
    case 'letter':
      return `${item.title}. ${maker} wrote this letter in ${yearText(item.year)}. Look closely at ${item.look}.`;
    default:
      return `${item.title}. We have this on loan from ${item.from} until ${item.until}. It was made in ${yearText(item.year)}. Look closely at ${item.look}.`;
  }
}
