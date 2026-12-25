#!/usr/bin/env node
// Checks the jobs themselves, with no model: the starting project has not done the job, and the
// worked answer has.
//
//   node experiments/shouting/prove.mjs [<job>...]
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCheck } from '../../src/try/check.mjs';
import { shoutingJobs } from './jobs.mjs';

const wanted = process.argv.slice(2);
const jobs = shoutingJobs().filter((job) => !wanted.length || wanted.includes(job.id));
let wrong = 0;
await Promise.all([0, 1, 2].map(async (lane) => {
  for (const job of jobs.filter((_, i) => i % 3 === lane)) {
    for (const answer of [false, true]) {
      const place = mkdtempSync(join(tmpdir(), 'loop-factory-prove-'));
      try {
        cpSync(job.start, place, { recursive: true });
        if (answer) cpSync(join(job.folder, 'done'), place, { recursive: true });
        const { pass, checks } = await runCheck(job, place);
        if (pass === answer) continue;
        wrong += 1;
        console.log(`WRONG  ${job.id}: ${answer ? `the worked answer fails: ${checks.map(({ why }) => why).join('; ')}` : 'the starting project already passes'}`);
      } finally {
        rmSync(place, { recursive: true, force: true });
      }
    }
  }
}));
console.log(`${jobs.length} jobs, ${wrong} wrong`);
process.exit(wrong || !jobs.length ? 1 : 0);
