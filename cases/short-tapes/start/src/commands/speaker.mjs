import { WrongUse } from '../options.mjs';
import { line } from './list.mjs';

export default {
  about: 'the tapes with this speaker, as in: tapes speaker Holm',
  options: { json: 'flag' },
  run({ options, words, tapes, print }) {
    const name = words.join(' ').toLowerCase();
    if (!name) throw new WrongUse('Which speaker? As in: tapes speaker Holm');
    const found = tapes.filter((tape) => tape.speaker.toLowerCase().includes(name)).sort((a, b) => a.number - b.number);
    if (options.json) return print(JSON.stringify(found));
    if (!found.length) return print('No tapes.');
    for (const tape of found) print(line(tape));
  }
};
