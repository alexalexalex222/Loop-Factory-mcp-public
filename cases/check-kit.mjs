// The small library every hidden check uses.
//
// A check is a program that opens the finished project and decides, on its own,
// whether the job was done. No model is involved. The agent never sees it: it is
// kept outside the folder the agent works in.
//
//   node cases/<job>/check.mjs <finished project folder>
//
// The last line it prints is the verdict. A run only counts as a pass when that
// line is there, so a project that quits the process early cannot pass by accident.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export { default as assert } from 'node:assert/strict';

// Whoever started this check only believes a verdict with this word in it. It is read here,
// before any of the project's code, and then it is gone.
const word = process.env.LOOP_FACTORY_WORD ? `${process.env.LOOP_FACTORY_WORD} ` : '';
delete process.env.LOOP_FACTORY_WORD;

const root = resolve(process.argv[2] || '.');
export const at = (...parts) => join(root, ...parts);
export const load = (file) => import(pathToFileURL(at(file)).href);
export const read = (file) => readFileSync(at(file), 'utf8');
export const has = (file) => existsSync(at(file));
export const list = (dir = '.') => readdirSync(at(dir), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1).replaceAll('\\', '/'))
  .sort();

/** Run one of the project's own scripts. Only for jobs marked "spawns" in job.json. */
export function run(args, { input = '', env = {} } = {}) {
  const out = spawnSync(process.execPath, args, {
    cwd: root, input, encoding: 'utf8', timeout: 10_000, env: { ...process.env, ...env }
  });
  return { code: out.status, out: out.stdout, err: out.stderr };
}

/** Run every named check, in order, and print the verdict. All of them must hold. */
export async function checks(named) {
  const rows = [];
  for (const [name, test] of Object.entries(named)) {
    let why = null;
    try {
      await withLimit(test(), 8_000);
    } catch (error) {
      why = String(error?.message || error).split('\n').slice(0, 12).join('\n').slice(0, 900);
    }
    rows.push({ name, ok: why === null, ...(why === null ? {} : { why }) });
    console.log(`${why === null ? 'yes' : 'NO '}  ${name}`);
  }
  const pass = rows.length > 0 && rows.every((row) => row.ok);
  process.stdout.write(`VERDICT ${word}${JSON.stringify({ pass, checks: rows })}\n`, () => process.exit(pass ? 0 : 1));
}

function withLimit(work, ms) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`took longer than ${ms / 1000} seconds`)), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}
