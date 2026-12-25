// The jobs of the shouting test, each with two rules in a plain and a shouted version.
import { fileURLToPath } from 'node:url';
import { loadJobs } from '../../src/try/jobs.mjs';

const path = (name) => fileURLToPath(new URL(name, import.meta.url));

export function shoutingJobs() {
  return loadJobs(path('./jobs/')).map((job) => {
    for (const rule of ['one', 'two']) {
      if (!job[rule]?.plain || !job[rule]?.loud) throw new Error(`${job.id} has no rule ${rule} in both versions`);
    }
    return { ...job, kit: path('./kit.mjs') };
  });
}
