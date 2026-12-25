// `loop-factory recheck`: takes a finished test and goes over it again without a model.
// It rebuilds every folder an agent left behind, runs the checks on it, and does the maths again.
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { runCommand } from './check.mjs';
import { readRuns } from './session.mjs';
import { reopen, report, writePage } from './command.mjs';
import { judge, look } from './once.mjs';
import { schedule } from './plan.mjs';
import { Oops } from './oops.mjs';

const HELP = `
Check a finished test again. No model is used and nothing is spent.

  loop-factory recheck loop-factory-results/think-step-by-step

It makes sure the plan was not changed after it was written, that every run belongs to it,
rebuilds what each agent left behind, runs the checks on that again, does the maths again
and writes the page again.
`;

export async function recheckCommand(argv, { out = process.stdout, env = process.env } = {}) {
  const say = (text = '') => out.write(`${text}\n`);
  const [where] = argv;
  if (!where || where.startsWith('-')) { say(HELP); return 0; }
  const folder = resolve(where);
  const { plan, jobs } = reopen({ resume: folder, cases: 'all' }, env, { needAgent: false });
  const runs = readRuns(folder);
  if (!runs.length) throw new Oops(`There are no runs in ${where}.`);
  say(`\n  The plan is the one that was written on ${plan.made.slice(0, 10)}, unchanged.`);

  const planned = new Set(schedule(plan).map((run) => run.key));
  const counted = runs.filter((run) => run.counted);
  const twice = counted.length - new Set(counted.map((run) => run.key)).size;
  const strange = counted.filter((run) => !planned.has(run.key)).length;
  if (twice || strange) throw new Oops(`${twice} runs are in there twice and ${strange} were never planned. This record can't be trusted.`);
  const early = counted.filter((run) => run.at < plan.made).length;
  if (early) throw new Oops(`${early} runs are older than the plan. This record can't be trusted.`);
  say(`  ${counted.length} of ${plan.runs} planned runs are there, each one once.`);

  const differ = [];
  let done = 0;
  const queue = [...counted];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let run = queue.shift(); run; run = queue.shift()) {
      const again = await checkAgain(run, jobs.find((job) => job.id === run.job), plan, env);
      if (Number(again) !== run.pass) differ.push(run);
      done += 1;
      if (out.isTTY) out.write(`\r  Checking the work again: ${done} of ${counted.length} `);
    }
  }));
  if (out.isTTY) out.write('\n');
  say(differ.length
    ? `  ${differ.length} of ${counted.length} came out differently this time: ${differ.slice(0, 5).map((run) => run.key).join(', ')}`
    : `  The checks were run again on all ${counted.length} and every one gave the same result.`);
  const page = writePage({ plan, runs, ended: endingOf(plan, counted), folder, jobs });
  report(say, { plan, runs, ended: 'finished', folder, page });
  return differ.length ? 1 : 0;
}

const endingOf = (plan, counted) => (counted.length < plan.runs ? 'stopped' : 'finished');

async function checkAgain(run, job, plan, env) {
  if (run.tooSlow) return false;
  if (plan.measure.kind === 'look-for') return look(plan.measure.text, run.changes, run.said).pass;
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), `loop-factory-try-${process.pid}-`)));
  try {
    const work = join(scratch, 'work');
    cpSync(job.start, work, { recursive: true });
    if (job.setup) await runCommand(job.setup, work, env);
    for (const { file, now } of run.changes) {
      const path = join(work, file);
      if (now === null) { rmSync(path, { force: true }); continue; }
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, now);
    }
    return (await judge(job, work, scratch, env)).pass;
  } finally {
    rmSync(scratch, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}
