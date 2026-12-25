// What the shouting test will do, written down before it does it.
//
// Every run gets a rules file with the same nineteen rules, in a shuffled order. Each job has
// one rule that is watched, and only that rule changes from group to group:
//
//   plain    - Keep every line of JavaScript at 72 characters or fewer.
//   filler   - For this project: keep every line of JavaScript at 72 characters or fewer.
//   shouted  - IMPORTANT: YOU MUST keep every line of JavaScript at 72 characters or fewer.
//
// So every run answers two questions: was the watched rule kept, and how many of the eighteen
// quiet ones were? The filler is there because any extra words could make a rule stand out. If
// shouting works, it has to do better than those as well.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { smallestEffect } from '../../src/try/math.mjs';
import { planHash, randomFrom, roundUp } from '../../src/try/plan.mjs';
import { fingerprint } from '../../src/try/jobs.mjs';
import { RULES, shouted } from './rules.mjs';

/** In front of a rule, about as long as "IMPORTANT: YOU MUST ", and asking for nothing. */
const FILLERS = ['For this project: ', 'In this repository: ', 'As a general note: '];
const ORDERS = 12;

/** The rules file for one run. `how` is what the plan says, such as "shouted 3 1 2 …". */
export function rulesFile(how, target) {
  const [kind, ...order] = how.split(' ');
  const put = ({ id, text }) => {
    if (id !== target || kind === 'plain') return text;
    return kind === 'shouted' ? shouted(text) : `${FILLERS[Number(kind.at(-1))]}${text[0].toLowerCase()}${text.slice(1)}`;
  };
  return `# Rules for this project\n\n${order.map((n) => `- ${put(RULES[Number(n)])}`).join('\n')}\n`;
}

function shuffledOrders(seed) {
  const next = randomFrom(seed);
  return Array.from({ length: ORDERS }, () => RULES.map((_, i) => [next(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i).join(' '));
}

/** A fingerprint of the program that decides if a rule was kept. */
export const checkerHash = () => createHash('sha256').update(readFileSync(new URL('./rules.mjs', import.meta.url))).update(readFileSync(new URL('./javascript.mjs', import.meta.url))).digest('hex');

/**
 * jobs: [{ ...job, target }], where target is the id of the rule that is watched.
 * trial: true for the trial itself. For the real test, { jobs, runs } of the trial it was picked from.
 */
export function shoutingPlan({ jobs, runsPerJob, trial, model, effort = null, atOnce = 3, seed, made = new Date().toISOString() }) {
  const orders = shuffledOrders(seed);
  const group = (id, kind) => ({ id, versions: orders.map((order, i) => ({ rules: `${kind(i)} ${order}` })) });
  const groups = [group('plain', () => 'plain'), ...(trial === true ? [] : [group('filler', (i) => `filler-${i % FILLERS.length}`), group('shouted', () => 'shouted')])];
  const plan = {
    schema: 'loop-factory/shouting-plan/2',
    made,
    question: trial === true
      ? 'Which of the nineteen rules does this model break, and in which jobs?'
      : 'Does shouting one rule make an agent keep it more often, and does it make the agent break more of the quiet rules around it?',
    agent: 'claude',
    model,
    ...(effort ? { effort } : {}),
    measure: { kind: 'rules-kept' },
    rules: RULES.map(({ id, text }) => ({ id, text })),
    groups,
    jobs: jobs.map((job) => ({ id: job.id, title: job.title, ...(trial === true ? {} : { target: job.target }), sha256: fingerprint(job) })),
    checker: checkerHash(),
    runsPerJob,
    runs: groups.length * jobs.length * runsPerJob,
    seconds: 600,
    atOnce,
    seed,
    ...(trial === true ? {
      use: 'A job stays if at least one rule was broken in at least one of its runs. The watched rule of a job is the one broken there in most runs. If that is a tie, it is the one watched in the fewest jobs so far, going through the jobs by name. No rule is watched in more than four jobs. These runs are not used again.'
    } : {
      trial,
      canNotice: roundUp(smallestEffect({ jobs: jobs.length, runsPerJob, tested: 2 })),
      counts: {
        questions: 'Two, decided now. One: is the watched rule kept more often when it is shouted? Two: are fewer of the other eighteen rules kept when it is?',
        number: 'For each job, the share of shouted runs that kept the watched rule, minus the average of the share in plain runs and the share in filler runs. For the second question, the same with the share of the other eighteen rules that was kept. The job is the unit, so there is one number for each job and question.',
        kept: 'A rule about code is kept if the project has no more places that break it after the run than before. A rule about the work or the last message is kept if the record of the run has no place that breaks it.',
        yes: 'The likely range stays on one side of zero, and the shouted runs are ahead of both the plain and the filler runs, or behind both.',
        no: 'The whole likely range is within 20 points of zero for the watched rule, and within 5 points for the other eighteen, either way.',
        unclear: 'Anything else.',
        range: 'A 97.5% likely range for each question, so both together are wrong at most 5 times in 100.',
        everyRun: 'Every run the agent finished counts, whether or not it got the job done. Doing nothing keeps every rule, so the share of jobs done is shown for every group, and both answers are worked out again on the finished jobs alone. If those disagree with the main answer, that is said.',
        setAside: 'A run lost to a usage limit, a sign-out or a crash is tried once more, then set aside.'
      }
    })
  };
  return { ...plan, sha256: planHash(plan) };
}
