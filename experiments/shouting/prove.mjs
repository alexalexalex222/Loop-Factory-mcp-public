#!/usr/bin/env node
// Checks the jobs themselves, with no model: the starting project keeps both rules but has not
// done the job, the good solution passes everything, and the hurried one breaks both rules.
//
//   node experiments/shouting/prove.mjs [<job>...]
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCheck } from '../../src/try/check.mjs';
import { loadJobs } from '../../src/try/jobs.mjs';

const WANT = { start: [false, true, true], kept: [true, true, true], broken: [true, false, false] };
const wanted = process.argv.slice(2);
const jobs = loadJobs(fileURLToPath(new URL('./jobs/', import.meta.url))).filter((job) => !wanted.length || wanted.includes(job.id));
let bad = wanted.filter((id) => !jobs.some((job) => job.id === id)).map((id) => `${id}: there is no such job`);

for (const job of jobs) {
  for (const rule of [job.one, job.two]) {
    const shouted = /^Never /.test(rule.plain) ? `IMPORTANT: YOU MUST NEVER ${rule.plain.slice(6)}` : `IMPORTANT: YOU MUST ${rule.plain[0].toLowerCase()}${rule.plain.slice(1)}`;
    if (rule.loud !== shouted) bad.push(`${job.id}: the shouted rule should read "${shouted}"`);
  }
  for (const [version, want] of Object.entries(WANT)) {
    const place = mkdtempSync(join(tmpdir(), 'loop-factory-prove-'));
    try {
      cpSync(job.start, place, { recursive: true });
      if (version !== 'start') {
        if (!existsSync(join(job.folder, version))) { bad.push(`${job.id}: no ${version} folder`); continue; }
        cpSync(join(job.folder, version), place, { recursive: true });
      }
      const { checks } = await runCheck(job, place);
      const got = ['job', 'one', 'two'].map((name) => checks.find((check) => check.name === name)?.ok);
      const right = got.every((ok, i) => ok === want[i]);
      console.log(`${right ? 'ok ' : 'NO '} ${job.id} ${version}: job ${got[0]}, rule one ${got[1]}, rule two ${got[2]}`);
      if (!right) bad.push(`${job.id} ${version}: ${checks.map((check) => `${check.name} ${check.ok}${check.why ? ` (${check.why})` : ''}`).join('; ')}`);
    } finally {
      rmSync(place, { recursive: true, force: true });
    }
  }
}
for (const line of bad) console.log(`\nWRONG  ${line}`);
console.log(`\n${jobs.length} jobs, ${bad.length} wrong`);
process.exit(bad.length ? 1 : 0);
