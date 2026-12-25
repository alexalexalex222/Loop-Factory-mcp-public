// Cases from a project's own history. Every commit that changed code and its tests together is
// a job somebody really had: go back to just before it, and let its own test say if it is done.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { filesIn } from './jobs.mjs';
import { Oops } from './oops.mjs';
import { buildCase, checkWorks, sayWhatNow, TEST_FILE } from './save-case.mjs';
import { ink } from '../terminal.mjs';

const NOT_CODE = /\.(md|mdx|txt|rst|lock|svg|png|jpe?g|gif|snap|map)$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|LICENSE|CHANGELOG[^/]*)$|(^|\/)(docs?|fixtures?|__snapshots__)\//i;
const BIGGEST = { files: 12, lines: 400 };

export async function casesFromHistory({ git, want, env, say, out }) {
  const look = wholeNumber(want.look, '--look', 200);
  const most = wholeNumber(want.most, '--most', 10);
  await checkWorks({ git, want, env });
  const commits = git.history(look);
  const passedOver = new Map();
  const skip = (why) => passedOver.set(why, (passedOver.get(why) || 0) + 1);
  const saved = [];
  let looked = 0;
  say(`\n  Looking for fixes that came with a test, newest first. Your check runs up to four times for each.\n`);
  for (const commit of commits) {
    if (saved.length >= most) break;
    looked += 1;
    const touched = git.touched(commit.sha);
    const code = (touched || []).filter(({ file }) => !TEST_FILE.test(file) && !NOT_CODE.test(file));
    if (!code.length || !touched.some(({ file, added }) => TEST_FILE.test(file) && added)) { skip('did not change code and a test together'); continue; }
    if (code.length > BIGGEST.files || code.reduce((sum, { added, removed }) => sum + added + removed, 0) > BIGGEST.lines) { skip(`too big for one small job (over ${BIGGEST.files} files or ${BIGGEST.lines} lines)`); continue; }
    const task = taskFrom(commit);
    if (!task) { skip('the commit message does not say what the job was'); continue; }
    if (out.isTTY) out.write(`  ${ink.dim(`${commit.short} ${commit.subject}`.slice(0, 90))}\r`);
    try {
      const made = await buildCase({
        git, start: { sha: `${commit.sha}~1`, words: `${commit.short}~1` }, fixed: { sha: commit.sha, words: commit.short },
        task, tell: withNames, want: { ...want, name: undefined }, env
      });
      saved.push(made);
      say(`  ${ink.bold('saved')}  ${made.id}  ${ink.dim(`${commit.short}, ${made.hidden.length === 1 ? 'one hidden test file' : `${made.hidden.length} hidden test files`}`)}`);
    } catch (error) {
      if (!(error instanceof Oops) || !error.short) throw error;
      skip(error.short);
    }
  }
  say(`\n  Looked at ${looked} ${looked === 1 ? 'commit' : 'commits'} and saved ${saved.length}.`);
  for (const [why, times] of [...passedOver].sort((a, b) => b[1] - a[1])) say(`  ${String(times).padStart(5)}  ${why}`);
  if (!saved.length) {
    say(`\n  Nothing was saved.\n`);
    return 1;
  }
  say(`\n  They are in ${ink.bold(join(saved[0].folder, '..'))}`);
  say('  Read the task in each job.json before you use it. It is your commit message, and that');
  say('  is often a worse brief than the one you would give an agent. You can edit it.');
  say('\n  Each case holds a copy of your code. Nothing was sent anywhere.');
  sayWhatNow(say, env);
  return 0;
}

function wholeNumber(value, name, otherwise) {
  if (value === undefined) return otherwise;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 5000) throw new Oops(`${name} needs a whole number from 1 to 5000.`);
  return number;
}

/** The commit message without its machinery, or null when it says nothing. */
export function taskFrom({ subject, body }) {
  const first = subject.replace(/^\w+(\([^)]*\))?!?:\s*/, '').replace(/\s*\(#\d+\)\s*$/, '').trim();
  const rest = body.split('\n')
    .filter((line) => !/^\s*(co-authored-by|signed-off-by|reviewed-by|change-id|cc|(fix(es)?|close[sd]?|resolve[sd]?|refs?|see)):?\s.*(#\d+|@|https?:)/i.test(line) && !/^[\w-]+-by:/i.test(line))
    .join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const words = first.split(/\s+/).filter((word) => /\p{L}{2,}/u.test(word));
  const vague = words.length < 3 || /^(wip|fix(es|ed)?|update[sd]?|more|misc|minor|various|clean\s?up)\b[\s\w]{0,12}$/i.test(first);
  if (vague && rest.length < 40) return null;
  const sentence = `${first[0].toUpperCase()}${first.slice(1)}${/[.!?]$/.test(first) ? '' : '.'}`;
  return rest ? `${sentence}\n\n${rest}` : sentence;
}

/**
 * A test calls things by name. If the fix invented a name and the message never says it, no agent
 * could pass, so the names that only the test and the fix know are added to the task.
 */
export function withNames({ task, start, fixed, changed, hidden }) {
  const read = (root, files) => files.map((file) => { try { return readFileSync(join(root, file), 'utf8'); } catch { return ''; } }).join('\n');
  const before = read(start, filesIn(start).filter((file) => !NOT_CODE.test(file)));
  const tests = read(fixed, hidden);
  const code = changed.filter((file) => !hidden.includes(file) && !NOT_CODE.test(file));
  const known = (name) => new RegExp(`(?<![\\w$])${name.replace(/[$]/g, '\\$')}(?![\\w$])`);
  const made = [...read(fixed, code).matchAll(/(?:\b(?:function\*?|class|const|let|var|def|func|fn|type|interface|enum|struct)\s+|[.{,(]\s*)([A-Za-z_$][\w$]{2,})/g)].map((match) => match[1]);
  const names = [...new Set(made)].filter((name) => known(name).test(tests) && !known(name).test(before) && !known(name).test(task)).slice(0, 12);
  const files = code.filter((file) => !filesIn(start).includes(file) && tests.includes(file.split('/').at(-1).replace(/\.\w+$/, '')) && !task.includes(file));
  const told = [
    ...(files.length ? [`New files go in ${files.join(', ')}.`] : []),
    ...(names.length ? [`Use these names: ${names.join(', ')}.`] : [])
  ];
  // On its own, a title such as "An order of 50 ships free." reads like a question about ships.
  return [`Make this change to the project in this folder: ${task}`, ...(told.length ? [told.join(' ')] : [])].join('\n\n');
}
