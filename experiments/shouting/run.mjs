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
import { answers, jobDone, judged, outcomes, targets } from './answer.mjs';
import { shoutingJobs } from './jobs.mjs';
import { checkerHash, rulesFile, shoutingPlan } from './plan.mjs';

const HOW = { model: 'claude-haiku-5-5', effort: 'low' };
const [what, ...rest] = process.argv.slice(2);
const flag = (name, otherwise) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : otherwise);
const place = (name) => fileURLToPath(new URL(`./results/${name}/`, import.meta.url));
const all = shoutingJobs();
const load = (name) => {
  const plan = JSON.parse(readFileSync(join(place(name), 'plan.json'), 'utf8'));
  return { plan, runs: judged(all, readRuns(place(name))) };
};
const percent = (share) => `${Math.round(share * 100)}%`;
const share = (list) => `${Math.round(list.reduce((a, b) => a + b, 0) * 100) / 100}/${list.length}`;
const brokenRules = (run) => Object.entries(run.broken).filter(([, places]) => places.length);

function write(name, plan) {
  if (existsSync(join(place(name), 'plan.json'))) throw new Error(`There is a ${name} plan already. A plan is written once.`);
  mkdirSync(place(name), { recursive: true });
  writeFileSync(join(place(name), 'plan.json'), `${JSON.stringify(plan, null, 2)}\n`);
  console.log(`${plan.jobs.length} jobs, ${plan.runs} runs.${plan.canNotice ? ` Notices a change of about ${plan.canNotice} in 100 or more.` : ''}`);
}

if (what === 'trial') {
  write('trial', shoutingPlan({ ...HOW, jobs: all, runsPerJob: Number(flag('--runs', 2)), trial: true, seed: 20261225 }));
} else if (what === 'plan') {
  const { plan, runs } = load('trial');
  const jobs = targets(plan, runs).map(({ id, target }) => ({ ...all.find((job) => job.id === id), target }));
  write('main', shoutingPlan({ ...HOW, jobs, runsPerJob: Number(flag('--runs', 3)), trial: { jobs: plan.jobs.length, runs: runs.length }, seed: 20261226 }));
} else if (what === 'go') {
  if (!rest.includes('--yes')) throw new Error('This starts real agents. Add --yes if you mean it.');
  const { plan } = load(rest[0]);
  const jobs = plan.jobs.map(({ id, sha256, target }) => {
    const job = all.find((one) => one.id === id);
    if (!job || fingerprint(job) !== sha256) throw new Error(`${id} changed after the plan was written`);
    return { ...job, target };
  });
  const { agent, path } = installedAgents().find((one) => one.agent.id === plan.agent);
  const stop = new AbortController();
  for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(name, () => stop.abort());
  const { ended } = await runPlan({
    plan, jobs, agent, path, folder: place(rest[0]), signal: stop.signal,
    once: (one) => runOnce({ ...one, effort: plan.effort, rules: rulesFile(one.rules, one.job.target) }),
    onProgress: ({ run, finished, total }) => console.log(`${finished}/${total} ${run.counted ? `${run.job} ${run.seconds}s` : `${run.key} lost: ${run.problem} ${run.text}`}`)
  });
  console.log(ended);
  process.exitCode = ended === 'finished' ? 0 : 1;
} else if (what === 'answer' && rest[0] === 'trial') {
  const { plan, runs } = load('trial');
  for (const run of runs) {
    console.log(`${run.key.padEnd(28)} ${jobDone(run) ? 'done    ' : 'not done'} ${brokenRules(run).map(([rule, places]) => `${rule} (${places[0]})`).join('; ') || 'kept all of them'}`);
  }
  for (const { id } of plan.rules) console.log(`${id.padEnd(16)} broken in ${runs.filter((run) => run.broken[id].length).length} of ${runs.length} runs`);
  const chosen = targets(plan, runs);
  console.log(`\n${chosen.length} of ${plan.jobs.length} jobs had a rule broken: ${chosen.map(({ id, target }) => `${id} ${target}`).join(', ')}`);
} else if (what === 'answer') {
  const { plan, runs } = load(rest[0]);
  if (plan.checker !== checkerHash()) console.log('The program that checks the rules changed after this plan was written.\n');
  for (const job of outcomes(plan, runs)) {
    console.log(`${job.id.padEnd(18)} ${job.target.padEnd(16)} ${['without', 'placebo', 'line'].map((group) => `${share(job.watched[group])} and ${share(job.quiet[group])}`).join('   ')}`);
  }
  for (const [title, only] of [['Every run', undefined], ['Only the runs that got the job done', jobDone]]) {
    console.log(`\n${title}`);
    for (const [question, answer] of Object.entries(answers(plan, runs, only))) {
      const { without, placebo, line } = answer.rates;
      console.log(`  ${question.padEnd(8)} ${answer.verdict} (${answer.why}). plain ${percent(without)}, filler ${percent(placebo)}, shouted ${percent(line)}. In 100: ${rangeInWords(answer, 'kept')}`);
    }
  }
  for (const { id } of plan.groups) {
    const mine = runs.filter((run) => run.group === id);
    console.log(`  ${id.padEnd(8)} jobs done ${mine.filter(jobDone).length} of ${mine.length}`);
  }
} else {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 11).map((line) => line.slice(3)).join('\n'));
}
