import { readFileSync } from 'node:fs';

const load = (language) => JSON.parse(readFileSync(new URL(`../words/${language}.json`, import.meta.url), 'utf8'));
const words = { en: load('en'), fr: load('fr'), es: load('es') };

export function say(language, key, values = {}) {
  const text = words[language][key];
  if (!text) throw new Error(`There is no text ${key} in ${language}`);
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}
