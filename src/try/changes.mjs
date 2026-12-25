// What an agent changed: the files before, the files after, and the lines in between.
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { filesIn } from './jobs.mjs';

const BIGGEST = 200_000;
// The agent's own folders, and what tools leave lying around, at any depth.
const NOT_WORK = /^(\.claude|\.codex)(\/|$)|(^|\/)(\.git|node_modules|__pycache__|\.pytest_cache|\.venv|\.DS_Store)(\/|$)/;
const STAND_IN = /^\[(a file of \d+ bytes, too big to keep|a binary file of \d+ bytes|a link)\]$/;

/** True for a file that is only described in the record, because it could not be kept. */
export const notKept = (text) => text !== null && STAND_IN.test(text);

/** Every text file that is new, gone or different. The rules file under test is not part of the work. */
export function changesBetween(before, after, rulesFile) {
  const skip = (name) => NOT_WORK.test(name) || name === rulesFile;
  const names = new Set([...filesIn(before, skip), ...filesIn(after, skip)]);
  const changes = [];
  for (const file of [...names].sort()) {
    const was = readText(join(before, file));
    const now = readText(join(after, file));
    if (was === now) continue;
    changes.push({ file, was, now });
  }
  return changes;
}

function readText(path) {
  let about;
  try { about = lstatSync(path); } catch { return null; }
  if (about.isSymbolicLink()) return '[a link]'; // never followed
  if (!about.isFile()) return null;
  if (about.size > BIGGEST) return `[a file of ${about.size} bytes, too big to keep]`;
  const bytes = readFileSync(path);
  return bytes.includes(0) ? `[a binary file of ${bytes.length} bytes]` : bytes.toString('utf8');
}

/** A line-by-line diff: ['same' | 'gone' | 'new', text][]. Small files only, so the plain method is fine. */
export function lineDiff(was, now) {
  const a = split(was);
  const b = split(now);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a.at(-1 - tail) === b.at(-1 - tail)) tail += 1;
  const x = a.slice(head, a.length - tail);
  const y = b.slice(head, b.length - tail);
  const middle = x.length * y.length > 4_000_000
    ? [...x.map((line) => ['gone', line]), ...y.map((line) => ['new', line])]
    : longestCommon(x, y);
  return [
    ...a.slice(0, head).map((line) => ['same', line]),
    ...middle,
    ...a.slice(a.length - tail).map((line) => ['same', line])
  ];
}

function split(text) {
  if (text === null || text === '') return [];
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

function longestCommon(x, y) {
  const table = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i -= 1) {
    for (let j = y.length - 1; j >= 0; j -= 1) {
      table[i][j] = x[i] === y[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { out.push(['same', x[i]]); i += 1; j += 1; }
    else if (i < x.length && (j >= y.length || table[i + 1][j] >= table[i][j + 1])) { out.push(['gone', x[i]]); i += 1; }
    else { out.push(['new', y[j]]); j += 1; }
  }
  return out;
}

export function countLines(changes) {
  let added = 0;
  let removed = 0;
  for (const change of changes) {
    for (const [kind] of lineDiff(change.was, change.now)) {
      if (kind === 'new') added += 1;
      if (kind === 'gone') removed += 1;
    }
  }
  return { files: changes.length, added, removed };
}
