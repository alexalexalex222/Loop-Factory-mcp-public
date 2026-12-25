// `loop-factory save-case`: turns something you fixed in your own project into a test job,
// or goes back through the project's history and does that for every fix that came with a test.
// A case is saved only after the check has failed on the old files and passed on the fixed ones.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { runCommand } from './check.mjs';
import { cutLinks, linksIn, newFolder, throwAway } from './folder.mjs';
import { filesIn, loadJobs, ownFolder } from './jobs.mjs';
import { RULES } from './math.mjs';
import { copy } from './once.mjs';
import { Oops } from './oops.mjs';
import { ink } from '../terminal.mjs';

export const SAVE_HELP = `
Keep a job from your own project, so rules can be tested on your kind of work.

  loop-factory save-case "Orders over 100 should ship free" --check "npm test"
  loop-factory save-case --from-history --check "npm test"

Run it inside a git project. The first form is for right after you fixed something. The
second goes back through your commits and makes a case of every fix that came with a test:
the agent starts from the files before the fix, and that test decides if it got there.

Either way it proves that the check fails before the fix and passes after it, twice. If it
can't prove that, nothing is saved. No agent is started and nothing is spent.

  --check COMMAND   ends with 0 when the job is done, for example "npm test"
  --setup COMMAND   run first in every fresh copy, for example "npm ci"
  --start COMMIT    the files the agent starts from
                    (the last commit if you have changes, or the one before it if not)
  --fixed COMMIT    the files where it is fixed (your changes, or the last commit)
  --hide PATH       a file the agent doesn't get to see. It is put in when the check runs.
                    Test files that came with the fix are hidden without asking.
  --name NAME       what to call it
  --look N          with --from-history: how many commits to look at (200)
  --most N          with --from-history: stop after saving this many (10)

Your check runs on old versions of your code, in a temporary copy. A CLAUDE.md or AGENTS.md
in the project is left out of the case, so every group starts from the same place. To test
on top of yours, use: loop-factory try "…" --rules CLAUDE.md --cases mine

A case holds a copy of your code. It stays in your home folder, outside every project.
`;

export const TEST_FILE = /(^|\/)(tests?|__tests__|spec|e2e)\/|(\.|_)(test|spec)\.\w+$|(^|\/)test_[^/]+\.py$/i;

const AGENT_FILE = /^(CLAUDE(\.local)?\.md|AGENTS(\.override)?\.md|\.claude(\/.*)?|\.codex(\/.*)?)$/;

export async function saveCase(argv, { out = process.stdout, env = process.env, cwd = process.cwd() } = {}) {
  const say = (text = '') => out.write(`${text}\n`);
  const { want, task } = readArgs(argv);
  if (want.help || !argv.length) { say(SAVE_HELP); return 0; }
  if (want['from-history'] && task) throw new Oops('With --from-history the words come from your commit messages, so leave out the task.');
  if (!want['from-history'] && !task) throw new Oops('Say what the job is, in the words you would give an agent. See: loop-factory save-case --help');
  if (!want.check) throw new Oops('It needs a --check: a command that ends with 0 when the job is done, for example --check "npm test".');

  const git = gitIn(cwd);
  if (want['from-history']) {
    const { casesFromHistory } = await import('./history.mjs');
    return casesFromHistory({ git, want, env, say, out });
  }
  const from = pickCommits(git, want);
  const { folder, hidden, leftOut } = await buildCase({ git, ...from, task, want, env });
  say(`\n  Before  ${from.start.words}`);
  say(`  After   ${from.fixed.words}`);
  if (hidden.length) say(`  Hidden  ${hidden.join(', ')}. The agent won't see ${hidden.length === 1 ? 'it' : 'them'}.`);
  if (leftOut.length) say(`  Left out ${leftOut.join(', ')}. To test on top of it: --rules ${leftOut[0]}`);
  say('\n  The check fails before the fix, twice.\n  The check passes after the fix, twice.');
  const files = filesIn(folder);
  const size = files.reduce((sum, file) => sum + statSync(join(folder, file)).size, 0);
  say(`\n  ${ink.bold('Saved.')} ${folder}`);
  say(`\n  This case holds a copy of your code: ${files.length} files, ${size > 1e6 ? `${(size / 1e6).toFixed(1)} MB` : `${Math.ceil(size / 1000)} KB`}. Nothing was sent anywhere.`);
  sayWhatNow(say, env);
  return 0;
}

export function sayWhatNow(say, env) {
  const mine = loadJobs('mine', env).length;
  say('  When you test a rule on it, that code goes to the agent you pick, the same as when');
  say('  you work on it yourself. The result page shows pieces of it too.');
  say(mine < RULES.fewestJobs
    ? `\n  You have ${mine} of your own. With fewer than ${RULES.fewestJobs}, use --cases all to add them to the shipped ones.\n`
    : `\n  You have ${mine} of your own. To use only those: loop-factory try "…" --cases mine\n`);
}

const refuse = (message, short) => Object.assign(new Oops(message), { short });

/** Makes one case out of two versions of a project, or throws and leaves nothing behind. */
export async function buildCase({ git, start: before, fixed: after, task, tell = null, want, env }) {
  const id = want.name ? slug(want.name) : slug(task.split('\n')[0], `fix-${(after.sha || before.sha).slice(0, 7)}`);
  const folder = join(ownFolder(env), id);
  if (existsSync(folder)) throw refuse(`You already have a case called ${id}. Give this one another --name, or delete ${folder}.`, 'you already have it');

  const scratch = newFolder();
  try {
    const start = join(scratch, 'start');
    const fixed = join(scratch, 'fixed');
    git.copyOut(before.sha, start);
    if (after.sha) git.copyOut(after.sha, fixed);
    else git.copyWorkingFiles(fixed);
    // The rules under test go where these would be, so the project's own ones can't stay in some groups only.
    // CLAUDE.md is often a link to AGENTS.md, so links count as well.
    const agentFiles = (place) => [...filesIn(place), ...linksIn(place).keys()].filter((file) => AGENT_FILE.test(file)).sort();
    const leftOut = agentFiles(start);
    for (const place of [start, fixed]) {
      for (const file of agentFiles(place)) rmSync(join(place, file));
      cutLinks(place); // a case holds everything it needs, so a link out of the project goes
    }
    const changed = different(start, fixed);
    if (!changed.length) throw refuse(`Nothing changed between ${before.words} and ${after.words}, so there is no fix to test against.`, 'nothing changed');
    const hidden = hideFiles({ changed, asked: want.hide || [], start, fixed, to: join(scratch, 'hidden') });
    if (changed.every((file) => hidden.includes(file))) throw refuse('The fix only changed files that are hidden from the agent, so there would be nothing for it to do.', 'only tests changed');
    await prove({ start, fixed, hidden: join(scratch, 'hidden'), want, env, scratch });

    const words = tell ? tell({ task, start, fixed, changed, hidden }) : task;
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    copy(start, join(folder, 'start'));
    if (hidden.length) copy(join(scratch, 'hidden'), join(folder, 'hidden'));
    writeFileSync(join(folder, 'job.json'), `${JSON.stringify({
      title: want.name || titleOf(task),
      task: words,
      check: want.check,
      ...(want.setup ? { setup: want.setup } : {}),
      set: 'own',
      start: before.sha,
      fixed: after.sha || 'uncommitted changes',
      saved: new Date().toISOString()
    }, null, 2)}\n`);
    return { id, folder, hidden, leftOut };
  } finally {
    throwAway(scratch);
  }
}

const titleOf = (task) => { const [first] = task.split('\n'); return first.length > 70 ? `${first.slice(0, 69)}…` : first; };

function readArgs(argv) {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        check: { type: 'string' }, setup: { type: 'string' }, start: { type: 'string' }, fixed: { type: 'string' },
        hide: { type: 'string', multiple: true }, name: { type: 'string' },
        'from-history': { type: 'boolean' }, look: { type: 'string' }, most: { type: 'string' }, help: { type: 'boolean', short: 'h' }
      }
    });
    return { want: values, task: positionals.join(' ').trim() };
  } catch (error) {
    throw new Oops(`${error.message.split('. ')[0]}. See: loop-factory save-case --help`);
  }
}

const slug = (text, otherwise = 'case') => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || otherwise;

/** Reads from the project's git and never changes it, not even its index. */
export function gitIn(cwd) {
  const run = (args, more = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], ...more });
  let root;
  try { root = realpathSync(run(['rev-parse', '--show-toplevel']).trim()); } catch { throw new Oops('This needs to run inside a git project.'); }
  const at = (args, more) => run(args, { cwd: root, ...more });
  const list = (args) => at(args).split('\0').filter(Boolean);
  return {
    dirty: () => at(['status', '--porcelain']).trim() !== '',
    find: (name) => { try { return at(['rev-parse', '--verify', '--quiet', `${name}^{commit}`]).trim(); } catch { return null; } },
    title: (sha) => at(['log', '-1', '--format=%h %s', sha]).trim(),
    history: (many) => at(['log', '--no-merges', '-n', String(many), '--format=%H%x1f%h%x1f%s%x1f%b%x1e']).split('\x1e')
      .map((row) => row.trim()).filter(Boolean).map((row) => {
        const [sha, short, subject, body = ''] = row.split('\x1f');
        return { sha, short, subject, body };
      }),
    /** [{ file, added, removed }], or null for the first commit of a project. */
    touched(sha) {
      try { at(['rev-parse', '--verify', '--quiet', `${sha}~1`]); } catch { return null; }
      return list(['diff-tree', '--no-commit-id', '--no-renames', '--numstat', '-r', '-z', sha]).map((row) => {
        const [added, removed, file] = row.split('\t');
        return { file, added: Number(added) || 0, removed: Number(removed) || 0 };
      });
    },
    copyOut(sha, to) {
      mkdirSync(to, { recursive: true });
      const env = { ...process.env, GIT_INDEX_FILE: `${to}.index` };
      at(['read-tree', sha], { env });
      at(['checkout-index', '-a', '-f', `--prefix=${to}/`], { env });
    },
    copyWorkingFiles(to) {
      for (const file of list(['ls-files', '-co', '--exclude-standard', '-z'])) {
        const source = join(root, file);
        let about;
        try { about = lstatSync(source); } catch { continue; } // deleted, and git doesn't know yet
        if (!about.isFile() && !about.isSymbolicLink()) continue;
        mkdirSync(dirname(join(to, file)), { recursive: true });
        copy(source, join(to, file));
      }
    }
  };
}

function pickCommits(git, want) {
  const named = (name) => {
    const sha = git.find(name);
    if (!sha) throw new Oops(`There is no commit called ${name}.`);
    return { sha, words: git.title(sha) };
  };
  const working = !want.fixed && git.dirty();
  const fixed = working ? { sha: null, words: 'your changes that are not committed yet' } : named(want.fixed || 'HEAD');
  const startName = want.start || (working ? 'HEAD' : `${want.fixed || 'HEAD'}~1`);
  if (!want.start && !git.find(startName)) throw new Oops('There is no commit before this one. Say where the fix began with --start.');
  return { start: named(startName), fixed };
}

function different(a, b) {
  const same = (file) => existsSync(join(a, file)) && existsSync(join(b, file)) && readFileSync(join(a, file)).equals(readFileSync(join(b, file)));
  return [...new Set([...filesIn(a), ...filesIn(b)])].filter((file) => !same(file)).sort();
}

/** Takes the tests that came with the fix out of what the agent sees, and keeps them for the check. */
function hideFiles({ changed, asked, start, fixed, to }) {
  const wanted = asked.map((path) => path.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, ''));
  const every = new Set([...filesIn(start), ...filesIn(fixed)]);
  const chosen = [...every].filter((file) => wanted.some((path) => file === path || file.startsWith(`${path}/`)));
  for (const path of wanted) if (!chosen.some((file) => file === path || file.startsWith(`${path}/`))) throw new Oops(`There is no ${path} to hide.`);
  const hidden = [...new Set([...chosen, ...changed.filter((file) => TEST_FILE.test(file) && existsSync(join(fixed, file)))])].sort();
  for (const file of hidden) {
    const right = existsSync(join(fixed, file)) ? join(fixed, file) : join(start, file);
    mkdirSync(dirname(join(to, file)), { recursive: true });
    copy(right, join(to, file));
    // A new test disappears from the start. An old test that changed stays there as it was.
    if (chosen.includes(file)) rmSync(join(start, file), { force: true });
  }
  return hidden;
}

/** Before and after, then both again, because a check that changes its mind on the same files is no use. */
async function prove({ start, fixed, hidden, want, env, scratch }) {
  for (const [time, files, right] of [[1, start, false], [1, fixed, true], [2, start, false], [2, fixed, true]]) {
    const which = right ? 'after the fix' : 'before the fix';
    const place = join(scratch, 'try-it');
    throwAway(place);
    copy(files, place);
    if (want.setup) {
      const ready = await runCommand(want.setup, place, env);
      if (ready.code !== 0) throw refuse(`The set-up command failed ${which}: ${want.setup}\n\n${last(ready)}`, 'the set-up command failed');
    }
    if (existsSync(hidden)) copy(hidden, place);
    const result = await runCommand(want.check, place, env);
    if ([126, 127].includes(result.code)) throw refuse(`The check could not start: ${want.check}\n\n${last(result)}`, 'the check could not start');
    if ((result.code === 0) === right) continue;
    if (time === 2) throw refuse(`Not saved. The check gave two different answers on the same files ${which}, so it can't be trusted.`, 'the check changed its mind on the same files');
    throw right
      ? refuse(`Not saved. The check still fails after the fix.${want.setup ? '' : ' A fresh copy has no installed packages, so you may need --setup "npm ci".'}\n\n${last(result)}`, 'the check still failed after the fix')
      : refuse('Not saved. The check already passes on the files from before the fix, so it would call every agent right. It needs a check that notices the problem.', 'the check already passed before the fix');
  }
}

/** Before going through a whole history: does this check pass on the project as it was last committed? */
export async function checkWorks({ git, want, env }) {
  const scratch = newFolder();
  try {
    const place = join(scratch, 'newest');
    git.copyOut('HEAD', place);
    if (want.setup) {
      const ready = await runCommand(want.setup, place, env);
      if (ready.code !== 0) throw new Oops(`The set-up command failed on your last commit: ${want.setup}\n\n${last(ready)}`);
    }
    const result = await runCommand(want.check, place, env);
    if (result.code !== 0) throw new Oops(`Your check fails on a fresh copy of your last commit, so it can't judge older ones.${want.setup ? '' : ' A fresh copy has no installed packages, so you may need --setup "npm ci".'}\n\n${last(result)}`);
  } finally {
    throwAway(scratch);
  }
}

const last = ({ text, errors }) => `${text}\n${errors}`.trim().split('\n').slice(-12).map((line) => `    ${line}`).join('\n');
