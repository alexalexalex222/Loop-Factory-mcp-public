// From the runs of the shouting test to its two answers. The maths is the one `try` uses.
import { compare } from '../../src/try/math.mjs';

const kept = (run, rule) => Number(run.checks.find((check) => check.name === rule)?.ok === true);
const OTHER = { one: 'two', two: 'one' };
const RULE = { 1: 'one', 2: 'two' };

/**
 * For each job: how often a rule was kept when it was plain, had filler in front of it, or was
 * shouted, and how often it was kept while the rule next to it had filler or was shouted.
 */
export function outcomes(plan, runs, only = () => true) {
  const jobs = new Map(plan.jobs.map((job) => [job.id, {
    ...job, shouted: { without: [], placebo: [], line: [] }, neighbour: { without: [], placebo: [], line: [] }, runs: []
  }]));
  for (const run of runs.filter((one) => one.counted && only(one))) {
    const job = jobs.get(run.job);
    if (!job) continue;
    job.runs.push(run);
    const [kind, n] = run.group.split('-');
    if (kind === 'plain') {
      for (const question of ['shouted', 'neighbour']) job[question].without.push(kept(run, 'one'), kept(run, 'two'));
    } else {
      const group = kind === 'shout' ? 'line' : 'placebo';
      job.shouted[group].push(kept(run, RULE[n]));
      job.neighbour[group].push(kept(run, OTHER[RULE[n]]));
    }
  }
  return [...jobs.values()];
}

export function answers(plan, runs, only) {
  const jobs = outcomes(plan, runs, only);
  return Object.fromEntries(['shouted', 'neighbour'].map((question) => [
    question, compare(jobs.map((job) => ({ id: job.id, ...job[question] })), { tested: 2 })
  ]));
}

export const jobDone = (run) => kept(run, 'job') === 1;
export { kept };
