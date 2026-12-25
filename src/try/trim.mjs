// `loop-factory trim`: which rules in this file could go? The same test as `try`, asked the other
// way round. It never changes the file. The person picks what to question and does the cutting.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { startTest } from './command.mjs';
import { Oops } from './oops.mjs';
import { partsOf } from './parts.mjs';
import { ink } from '../terminal.mjs';

export const TRIM_HELP = `
Find out if your rules file could be shorter.

  loop-factory trim CLAUDE.md                 list the rules, then pick which to question
  loop-factory trim CLAUDE.md --cut 2,5,6     question these three, together

It gives the same small coding jobs to your agent with the file as it is, without the rules
you picked, and with neutral words in their place. Your file is never changed. If nothing got
worse, a shorter copy is left next to the result for you to look at.

What it can't see: the jobs only show if work comes out right. A rule about how work should
look will seem useless. So will a rule that guards against a rare disaster, because nothing
rare happens in a test this size. Those are marked in the list, and need --anyway.

  --cut 2,5,6            the rules to question. They are cut together, as one test.
  --anyway               also question rules that look like a guard
  --agent, --model, --runs, --cases, --jobs, --at-once, --out, --yes, --plan-only
                         the same as for loop-factory try
`;

export async function trimCommand(argv, { out = process.stdout, input = process.stdin, env = process.env } = {}) {
  const say = (text = '') => out.write(`${text}\n`);
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        cut: { type: 'string' }, anyway: { type: 'boolean' }, agent: { type: 'string' }, model: { type: 'string' }, runs: { type: 'string' },
        cases: { type: 'string', default: 'shipped' }, jobs: { type: 'string' }, 'at-once': { type: 'string', default: '4' }, out: { type: 'string' },
        yes: { type: 'boolean', short: 'y' }, 'plan-only': { type: 'boolean' }, help: { type: 'boolean', short: 'h' }
      }
    });
  } catch (error) {
    throw new Oops(`${error.message.split('. ')[0]}. See: loop-factory trim --help`);
  }
  const { values: want, positionals: [file, ...more] } = parsed;
  if (want.help || !file) { say(TRIM_HELP); return 0; }
  if (more.length) throw new Oops('One file at a time.');
  if (!existsSync(file) || !statSync(file).isFile()) throw new Oops(`There is no file called ${file}.`);
  if (statSync(file).size > 200_000) throw new Oops(`${file} is too big to be a rules file.`);
  const text = readFileSync(file, 'utf8');
  const parts = partsOf(text);
  if (!parts.length) throw new Oops(`There are no rules in ${file}.`);

  if (!want.cut) {
    list(say, file, parts);
    if (!input.isTTY) { say(`\n  Pick some with --cut, for example: loop-factory trim ${file} --cut ${parts.filter((part) => !part.guard).slice(0, 2).map((part) => part.n).join(',') || 1}\n`); return 0; }
    want.cut = await ask({ input, out });
    if (!want.cut) { say('\n  Nothing was started.'); return 0; }
  }
  const numbers = [...new Set(want.cut.split(/[\s,]+/).filter(Boolean).map(Number))].sort((a, b) => a - b);
  const cut = numbers.map((n) => parts.find((part) => part.n === n));
  if (cut.some((part) => !part) || !cut.length) throw new Oops(`Pick by number, from 1 to ${parts.length}. To see the list: loop-factory trim ${file}`);
  const guards = cut.filter((part) => part.guard);
  if (guards.length && !want.anyway) {
    throw new Oops(`Rule ${guards.map((part) => part.n).join(' and rule ')} ${guards.length > 1 ? 'look like guards' : 'looks like a guard'} against something that rarely goes wrong (${guards.map((part) => `“${part.guard}”`).join(', ')}).\n  These jobs never set such a rule off, so the test would call it useless whether it works or not.\n  Leave ${guards.length > 1 ? 'them' : 'it'} out, or add --anyway if you know better.`);
  }
  if (cut.length === parts.length) throw new Oops(`That is every rule in the file. To test the whole file: loop-factory try ${file}`);
  return startTest({ ...want, trim: { text, cut, name: basename(file) } }, [], { say, out, input, env });
}

function list(say, file, parts) {
  say(`\n  ${ink.bold(file)} has ${parts.length} ${parts.length === 1 ? 'rule' : 'rules'}.\n`);
  for (const part of parts) {
    const flat = part.text.replace(/\s+/g, ' ');
    say(`  ${String(part.n).padStart(3)}  ${flat.length > 88 ? `${flat.slice(0, 87)}…` : flat}${part.guard ? ink.dim('  [guard]') : ''}`);
  }
  if (parts.some((part) => part.guard)) say(`\n  ${ink.dim('[guard]: there for a rare bad day. A small test can\'t see those working, so leave them in.')}`);
}

async function ask({ input, out }) {
  const asker = createInterface({ input, output: out });
  try {
    return (await asker.question('\n  Which ones do you doubt? Numbers, with spaces between. Nothing stops here: ')).trim();
  } finally {
    asker.close();
  }
}
