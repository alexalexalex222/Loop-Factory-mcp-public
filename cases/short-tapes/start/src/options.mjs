/** Somebody typed a command the wrong way. */
export class WrongUse extends Error {}

/**
 * Split what was typed into options and words. `known` has the options of the command:
 * `flag` for one that stands alone, `value` for one with a value, as in `--from 7` or `--from=7`.
 * Values are text, just as they were typed.
 */
export function readOptions(args, known) {
  const options = {};
  const words = [];
  const left = [...args];
  while (left.length) {
    const word = left.shift();
    const [, name, , value] = word.match(/^--([a-z]+)(=(.*))?$/) ?? [];
    if (!name) words.push(word);
    else if (!Object.hasOwn(known, name)) throw new WrongUse(`There is no option --${name}`);
    else options[name] = known[name] === 'flag' ? true : value ?? left.shift();
  }
  return { options, words };
}
