// `loop-factory cases`: what the test jobs are.
import { loadJobs, ownFolder } from './jobs.mjs';
import { ink } from '../terminal.mjs';

export function listCases(argv, { out = process.stdout, env = process.env } = {}) {
  const say = (text = '') => out.write(`${text}\n`);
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
