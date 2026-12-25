#!/usr/bin/env node
// Runs the shouting test. It starts real agents and spends a real plan, so it does nothing
// without --yes.
//
//   node experiments/shouting/run.mjs trial [--runs 2]        write the trial plan
//   node experiments/shouting/run.mjs plan [--runs 3]         pick the jobs from the trial, write the main plan
//   node experiments/shouting/run.mjs go trial|main --yes     run it, or carry on where it stopped
//   node experiments/shouting/run.mjs answer trial|main       what came out
//
// Ctrl-C, or a file called STOP in the results folder, ends every agent it started.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installedAgents } from '../../src/try/agents.mjs';
import { rangeInWords } from '../../src/try/answer.mjs';
import { fingerprint } from '../../src/try/jobs.mjs';
import { runOnce } from '../../src/try/once.mjs';
import { readRuns, runPlan } from '../../src/try/session.mjs';
import { answers, jobDone, kept, outcomes } from './answer.mjs';
import { shoutingJobs } from './jobs.mjs';
import { fill, shoutingPlan } from './plan.mjs';

const MODEL = 'claude-haiku-5-5';
const [what, ...rest] = process.argv.slice(2);
const flag = (name, otherwise) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : otherwise);
const place = (name) => fileURLToPath(new URL(`./results/${name}/`, import.meta.url));
const load = (name) => ({ plan: JSON.parse(readFileSync(join(place(name), 'plan.json'), 'utf8')), runs: readRuns(place(name)) });
const share = (list) => `${list.reduce((a, b) => a + b, 0)}/${list.length}`;

function write(name, plan) {
  if (existsSync(join(place(name), 'plan.json'))) throw new Error(`There is a ${name} plan already. A plan is written once.`);
  mkdirSync(place(name), { recursive: true });
  writeFileSync(join(place(name), 'plan.json'), `${JSON.stringify(plan, null, 2)}\n`);
  console.log(`${plan.jobs.length} jobs, ${plan.runs} runs.${plan.canNotice ? ` Notices a change of about ${plan.canNotice} in 100 or more.` : ''}`);
}

function usable() {
  const { plan, runs } = load('trial');
  return new Set(outcomes(plan, runs).filter((job) => job.runs.some((run) => !kept(run, 'one') || !kept(run, 'two'))).map((job) => job.id));
}

if (what === 'trial') {
  write('trial', shoutingPlan({ jobs: shoutingJobs(), runsPerJob: Number(flag('--runs', 2)), trial: true, model: MODEL, seed: 20261225 }));
} else if (what === 'plan') {
  const good = usable();
  write('main', shoutingPlan({ jobs: shoutingJobs().filter((job) => good.has(job.id)), runsPerJob: Number(flag('--runs', 3)), model: MODEL, seed: 20261226 }));
} else if (what === 'go') {
  if (!rest.includes('--yes')) throw new Error('This starts real agents. Add --yes if you mean it.');
  const { plan } = load(rest[0]);
  const jobs = shoutingJobs().filter((job) => plan.jobs.some((planned) => planned.id === job.id));
  for (const planned of plan.jobs) if (fingerprint(jobs.find((job) => job.id === planned.id)) !== planned.sha256) throw new Error(`${planned.id} changed after the plan was written`);
  const { agent, path } = installedAgents().find((one) => one.agent.id === plan.agent);
  const stop = new AbortController();
  for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(name, () => stop.abort());
  const { ended } = await runPlan({
    plan, jobs, agent, path, folder: place(rest[0]), signal: stop.signal,
    once: (one) => runOnce({ ...one, rules: fill(one.rules, one.job) }),
    onProgress: ({ run, finished, total }) => console.log(`${finished}/${total} ${run.counted ? `${run.key} ${run.seconds}s` : `${run.key} lost: ${run.problem} ${run.text}`}`)
  });
  console.log(ended);
  process.exitCode = ended === 'finished' ? 0 : 1;
} else if (what === 'answer') {
  const { plan, runs } = load(rest[0]);
  const jobs = outcomes(plan, runs);
  const of = (job, group, rule) => share(job.runs.filter((run) => run.group === group).map((run) => kept(run, rule))).padEnd(4);
  for (const job of jobs) {
    console.log(`${job.id.padEnd(20)} done ${share(job.runs.map((run) => Number(jobDone(run)))).padEnd(6)}${plan.groups.map(({ id }) => `${id} ${of(job, id, 'one')} ${of(job, id, 'two')}`).join('  ')}`);
  }
  if (rest[0] === 'trial') {
    console.log(`\n${usable().size} of ${jobs.length} jobs had a rule broken at least once.`);
  } else {
    for (const [title, only] of [['every run', undefined], ['only the runs that got the job done', jobDone]]) {
      console.log(`\n${title}`);
      for (const [question, answer] of Object.entries(answers(plan, runs, only))) {
        const { without, placebo, line } = answer.rates;
        console.log(`  ${question.padEnd(10)} ${answer.verdict} (${answer.why}). plain ${(without * 100).toFixed(0)}%, filler ${(placebo * 100).toFixed(0)}%, shouted ${(line * 100).toFixed(0)}%. In 100: ${rangeInWords(answer, 'kept')}`);
      }
    }
  }
} else {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 11).map((line) => line.slice(3)).join('\n'));
}
