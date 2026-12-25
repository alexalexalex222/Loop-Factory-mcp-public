import list from './commands/list.mjs';
import short from './commands/short.mjs';
import speaker from './commands/speaker.mjs';
import { readOptions, WrongUse } from './options.mjs';

const COMMANDS = { list, short, speaker };

/** Run one command. Gives back the exit code. */
export function run(args, { tapes, print, complain }) {
  const [name = 'help', ...others] = args;
  try {
    if (name === 'help') {
      for (const [known, command] of Object.entries(COMMANDS)) print(`tapes ${known.padEnd(10)}${command.about}`);
      return 0;
    }
    if (!Object.hasOwn(COMMANDS, name)) throw new WrongUse(`There is no command ${name}. Try: tapes help`);
    const command = COMMANDS[name];
    const { options, words } = readOptions(others, command.options);
    command.run({ options, words, tapes, print });
    return 0;
  } catch (error) {
    if (!(error instanceof WrongUse)) throw error;
    complain(error.message);
    return 2;
  }
}
