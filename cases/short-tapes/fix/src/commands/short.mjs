import { WrongUse } from '../options.mjs';
import { line, minutesOf } from './list.mjs';

export default {
  about: 'the tapes shorter than 3 minutes, or as in: tapes short --under 5',
  options: { json: 'flag', under: 'value' },
  run({ options, tapes, print }) {
    const under = 'under' in options ? minutes(options.under) : 3;
    const found = tapes
      .filter((tape) => minutesOf(tape) !== null && minutesOf(tape) < under)
      .sort((a, b) => a.number - b.number);
    if (options.json) return print(JSON.stringify(found));
    if (!found.length) return print('No tapes.');
    for (const tape of found) print(line(tape));
  }
};

function minutes(text) {
  if (!/^\d+(\.\d+)?$/.test(text?.trim() ?? '')) throw new WrongUse('How many minutes? As in: tapes short --under 5');
  return Number(text);
}
