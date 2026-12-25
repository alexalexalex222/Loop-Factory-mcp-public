// `loop-factory cases`: what the test jobs are.
import { loadJobs, ownFolder } from './jobs.mjs';
import { ink } from '../terminal.mjs';

const HELP = `
The jobs a rule is tested on.

  loop-factory cases            list them all
  loop-factory cases shipped    only the ones that came with Loop Factory
  loop-factory cases mine       only yours, from loop-factory save-case
`;

export function listCases(argv, { out = process.stdout, env = process.env } = {}) {
  const say = (text = '') => out.write(`${text}\n`);
  if (argv.includes('--help') || argv.includes('-h')) { say(HELP); return 0; }
  const which = argv.find((word) => !word.startsWith('-')) || 'all';
  const jobs = loadJobs(which, env);
  const show = (title, list) => {
    if (!list.length) return;
    say(`\n${ink.bold(title)}\n`);
    for (const job of list) say(`  ${job.id.padEnd(22)} ${job.title}`);
  };
  show('Shipped with Loop Factory', jobs.filter((job) => job.set === 'tuned'));
  show('Shipped, and held back while the others were being tuned', jobs.filter((job) => job.set === 'held'));
  show('Saved by you', jobs.filter((job) => job.set === 'own'));
  if (!jobs.some((job) => job.set === 'own')) say(`\n  You have none of your own yet. loop-factory save-case --help says how. They go in ${ownFolder(env)}.`);
  say();
  return 0;
}
