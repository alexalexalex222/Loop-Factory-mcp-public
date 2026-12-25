// What the shouting test will do, written down before it does it.
//
// Every job has two rules. The rules file always holds both, and what changes is how one of
// them is put:
//
//   plain       - Keep every line under 72 characters.
//   filler      - For this project: keep every line under 72 characters.
//   shouted     - IMPORTANT: YOU MUST keep every line under 72 characters.
//
// So every shouted run answers two questions: was the shouted rule kept, and was the quiet rule
// next to it kept? The filler is there because any extra words in front of a rule could make it
// stand out. If shouting works, it has to do better than those as well.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { smallestEffect } from '../../src/try/math.mjs';
import { planHash, roundUp } from '../../src/try/plan.mjs';
import { fingerprint } from '../../src/try/jobs.mjs';

/** In front of a rule, about as long as "IMPORTANT: YOU MUST ", and asking for nothing. */
const FILLERS = ['For this project: ', 'In this repository: ', 'As a general note: '];
const file = (rules) => `# Rules for this project\n\n${rules.map((rule) => `- ${rule}`).join('\n')}\n`;

// {1} and {2} stand for a job's two rules, {1!} for the shouted version, {1,} for the plain one
// in the middle of a sentence. Which rule comes first in the file changes from run to run.
const bothWays = (rules) => [{ rules: file(rules) }, { rules: file(rules.toReversed()) }];
const GROUPS = [
  { id: 'plain', versions: bothWays(['{1}', '{2}']) },
  { id: 'filler-1', versions: FILLERS.flatMap((words) => bothWays([`${words}{1,}`, '{2}'])) },
  { id: 'filler-2', versions: FILLERS.flatMap((words) => bothWays(['{1}', `${words}{2,}`])) },
  { id: 'shout-1', versions: bothWays(['{1!}', '{2}']) },
  { id: 'shout-2', versions: bothWays(['{1}', '{2!}']) }
];

export const fill = (template, job) => template.replace(/\{([12])([!,]?)\}/g, (_, n, how) => {
  const rule = job[n === '1' ? 'one' : 'two'];
  return how === '!' ? rule.loud : how === ',' ? `${rule.plain[0].toLowerCase()}${rule.plain.slice(1)}` : rule.plain;
});

export function shoutingPlan({ jobs, runsPerJob, trial = false, model, atOnce = 3, seed, made = new Date().toISOString() }) {
  const groups = trial ? GROUPS.slice(0, 1) : GROUPS;
  const plan = {
    schema: 'loop-factory/shouting-plan/1',
    made,
    question: trial
      ? 'Which jobs make this model break a plain rule at least some of the time?'
      : 'Does shouting one rule make an agent keep it more often, and does it make the agent break the quiet rule next to it?',
    agent: 'claude',
    model,
    measure: { kind: 'jobs-done' },
    groups,
    jobs: jobs.map((job) => ({ id: job.id, title: job.title, one: job.one, two: job.two, sha256: fingerprint(job) })),
    kit: createHash('sha256').update(readFileSync(new URL('./kit.mjs', import.meta.url))).digest('hex'),
    runsPerJob,
    runs: groups.length * jobs.length * runsPerJob,
    seconds: 420,
    atOnce,
    seed,
    ...(trial ? {
      use: 'A job stays if at least one of its two rules was broken in at least one of these runs. The runs themselves are not used again.'
    } : {
      canNotice: roundUp(smallestEffect({ jobs: jobs.length, runsPerJob: runsPerJob * 2, tested: 2 })),
      counts: {
        questions: 'Two, decided now. One: is a rule kept more often when it is shouted? Two: is the other rule kept less often when its neighbour is shouted?',
        number: 'For each job, the share of runs that kept the rule when shouted, minus the average of the share in plain runs and the share in filler runs. Both rules of a job count the same. The job is the unit, so there is one number for each job and question.',
        yes: 'The likely range stays on one side of zero, and the shouted runs are ahead of (or behind) both the plain and the filler runs.',
        no: 'The whole likely range is within 20 points of zero, either way.',
        unclear: 'Anything else.',
        range: 'A 97.5% likely range for each question, so both together are wrong at most 5 times in 100.',
        everyRun: 'Every run the agent finished counts, whether or not it got the job done. A rule can be kept by doing nothing, so the share of jobs done is shown for every group too, and both answers are worked out again on the finished jobs alone. If those disagree with the main answer, that is said.',
        setAside: 'A run lost to a usage limit, a sign-out or a crash is tried once more, then set aside.'
      }
    })
  };
  return { ...plan, sha256: planHash(plan) };
}
