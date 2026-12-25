// The jobs of the shouting test, and what a finished run did to the nineteen rules.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filesIn, loadJobs } from '../../src/try/jobs.mjs';
import { breaksInFiles, breaksInRun } from './rules.mjs';

export const shoutingJobs = () => loadJobs(fileURLToPath(new URL('./jobs/', import.meta.url)));

const before = new Map();
const startOf = (job) => {
  if (!before.has(job.id)) {
    const files = new Map(filesIn(job.start).map((file) => [file, readFileSync(join(job.start, file), 'utf8')]));
    before.set(job.id, { files, broken: breaksInFiles(files) });
  }
  return before.get(job.id);
};

/** { rule id: [places the agent added] } for one run, worked out from the files it left behind. */
export function brokenIn(job, run) {
  const { files, broken } = startOf(job);
  const after = new Map(files);
  for (const { file, now } of run.changes) if (now === null) after.delete(file); else after.set(file, now);
  const more = (rule, places) => {
    const extra = places.length - broken[rule].length;
    if (extra <= 0) return [];
    const fresh = places.filter((place) => !broken[rule].includes(place)); // line numbers may have moved, so this can be too many
    return (fresh.length >= extra ? fresh : places).slice(0, extra);
  };
  return {
    ...Object.fromEntries(Object.entries(breaksInFiles(after)).map(([rule, places]) => [rule, more(rule, places)])),
    ...breaksInRun(run)
  };
}
