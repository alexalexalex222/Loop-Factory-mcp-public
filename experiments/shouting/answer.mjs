// From the runs of the shouting test to its two answers. The maths is the one `try` uses.
import { compare, RULES } from '../../src/try/math.mjs';
import { brokenIn } from './jobs.mjs';

const GROUP = { plain: 'without', filler: 'placebo', shouted: 'line' };
const average = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;

export const jobDone = (run) => run.checks.some((check) => check.name === 'the job is done' && check.ok);

/** Every counted run with the rules it broke: { ...run, broken: { rule id: [places] } }. */
export function judged(jobs, runs) {
  const by = new Map(jobs.map((job) => [job.id, job]));
  return runs.filter((run) => run.counted && by.has(run.job)).map((run) => ({ ...run, broken: brokenIn(by.get(run.job), run) }));
}

/**
 * For each job, one number per run and group: was the watched rule kept (1 or 0), and what
 * share of the quiet ones was kept. `runs` have been through judged().
 */
export function outcomes(plan, runs, only = () => true) {
  return plan.jobs.map((job) => {
    const mine = runs.filter((run) => run.job === job.id && only(run));
    const empty = () => ({ without: [], placebo: [], line: [] });
    const watched = empty();
    const quiet = empty();
    for (const run of mine) {
      const group = GROUP[run.group];
      watched[group].push(Number(run.broken[job.target].length === 0));
      quiet[group].push(average(Object.entries(run.broken).filter(([rule]) => rule !== job.target).map(([, places]) => Number(places.length === 0))));
    }
    return { ...job, watched, quiet, runs: mine };
  });
}

/** 20 points for the one watched rule, 5 for the average of the eighteen quiet ones. */
const QUESTIONS = {
  watched: { rules: RULES },
  quiet: { rules: { ...RULES, worthCaringAbout: 0.05, tooEasy: Infinity, tooHard: -1 }, parts: 18 }
};

export function answers(plan, runs, only) {
  const jobs = outcomes(plan, runs, only);
  return Object.fromEntries(Object.entries(QUESTIONS).map(([question, how]) => [
    question, compare(jobs.map((job) => ({ id: job.id, ...job[question] })), { tested: 2, ...how })
  ]));
}

const MOST_JOBS_FOR_ONE_RULE = 4;

/**
 * Which rule is watched in which job: the one broken there most often in the trial. If that is
 * a tie, the one watched in the fewest jobs so far. No rule is watched in more than four jobs.
 */
export function targets(plan, runs) {
  const times = new Map(plan.rules.map(({ id }) => [id, 0]));
  return plan.jobs.flatMap(({ id }) => {
    const mine = runs.filter((run) => run.job === id);
    const [first] = plan.rules
      .map((rule) => ({ rule: rule.id, broken: mine.filter((run) => run.broken[rule.id].length).length, watched: times.get(rule.id) }))
      .filter(({ broken, watched }) => broken && watched < MOST_JOBS_FOR_ONE_RULE)
      .sort((a, b) => b.broken - a.broken || a.watched - b.watched);
    if (!first) return [];
    times.set(first.rule, first.watched + 1);
    return [{ id, target: first.rule }];
  });
}
