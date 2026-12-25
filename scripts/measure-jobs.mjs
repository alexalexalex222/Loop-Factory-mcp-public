#!/usr/bin/env node
// How often does a model get each job right with no help at all?
//
//   node scripts/measure-jobs.mjs --model claude-haiku-5-5 --effort low --runs 4 [--at-once 3] <job> [<job>...]
//
// This is how the shipped jobs were tuned. Every run is added to cases/tuning.jsonl with a
// fingerprint of the job as it stood, so the history of each job can be read back.
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { AGENTS, installedAgents } from '../src/try/agents.mjs';
import { fingerprint, loadJobs } from '../src/try/jobs.mjs';
import { runOnce } from '../src/try/once.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    agent: { type: 'string', default: 'claude' },
    model: { type: 'string' },
    effort: { type: 'string' },
    runs: { type: 'string', default: '4' },
    'at-once': { type: 'string', default: '3' }
  }
});
const log = fileURLToPath(new URL('../cases/tuning.jsonl', import.meta.url));
const agent = AGENTS[values.agent];
const found = installedAgents().find((one) => one.agent === agent);
if (!found) throw new Error(`${agent.name} is not installed`);
const model = values.model || agent.model;
const jobs = loadJobs().filter((job) => positionals.includes(job.id));
if (jobs.length !== positionals.length) throw new Error('Some of those jobs do not exist');

const stop = new AbortController();
process.on('SIGINT', () => stop.abort());
const queue = Array.from({ length: Number(values.runs) }, () => jobs).flat();
const score = new Map(jobs.map((job) => [job.id, []]));

await Promise.all(Array.from({ length: Number(values['at-once']) }, async () => {
  while (queue.length && !stop.signal.aborted) {
    const job = queue.shift();
    const run = await runOnce({ job, rules: null, agent, path: found.path, model, effort: values.effort, signal: stop.signal });
    if (!run.counted) {
      console.log(`${job.id}  set aside: ${run.problem} ${run.text}`);
      if (run.problem !== 'crash') stop.abort();
      continue;
    }
    const missed = run.checks.filter((check) => !check.ok).map((check) => check.name);
    score.get(job.id).push(run.pass);
    appendFileSync(log, `${JSON.stringify({
      at: new Date().toISOString(), job: job.id, sha256: fingerprint(job), model, ...(values.effort ? { effort: values.effort } : {}), pass: run.pass, missed, seconds: run.seconds
    })}\n`);
    console.log(`${job.id}  ${run.pass ? 'right' : `missed: ${missed.join(' / ')}`}  ${run.seconds}s`);
  }
}));
for (const [id, passes] of score) console.log(`== ${id} ${passes.reduce((a, b) => a + b, 0)} of ${passes.length}`);
