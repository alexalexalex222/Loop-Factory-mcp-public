// `loop-factory save-case`: turns something you fixed in your own project into a test job.
// It is saved only after the check has failed on the old files and passed on the fixed ones.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { runCommand } from './check.mjs';
import { filesIn, loadJobs, ownFolder } from './jobs.mjs';
import { RULES } from './math.mjs';
import { Oops } from './oops.mjs';
import { ink } from '../terminal.mjs';

export const SAVE_HELP = `
Keep a job from your own project, so rules can be tested on your kind of work.

  loop-factory save-case "Orders over 100 should ship free" --check "npm test"

Run it inside a git project, right after you fixed something. It takes the files from
before the fix and your check command, and proves that the check fails before the fix and
passes after it. If it can't prove that, nothing is saved.

  --check COMMAND   ends with 0 when the job is done, for example "npm test"
  --setup COMMAND   run first in every fresh copy, for example "npm ci"
  --start COMMIT    the files the agent starts from
                    (the last commit if you have changes, or the one before it if not)
  --fixed COMMIT    the files where it is fixed (your changes, or the last commit)
  --hide PATH       a file the agent doesn't get to see. It is put in when the check runs.
                    Test files that came with the fix are hidden without asking.
  --name NAME       what to call it

A case holds a copy of your code. It stays in your home folder, outside every project.
`;

const TEST_FILE = /(^|\/)(tests?|__tests__|spec|e2e)\/|(\.|_)(test|spec)\.\w+$|(^|\/)test_[^/]+\.py$/i;

export async function saveCase(argv, { out = process.stdout, env = process.env, cwd = process.cwd() } = {}) {
  const say = (text = '') => out.write(`${text}\n`);
  const { want, task } = readArgs(argv);
  if (want.help || !argv.length) { say(SAVE_HELP); return 0; }
  if (!task) throw new Oops('Say what the job is, in the words you would give an agent. See: loop-factory save-case --help');
  if (!want.check) throw new Oops('It needs a --check: a command that ends with 0 when the job is done, for example --check "npm test".');

  const git = gitIn(cwd);
  const from = pickCommits(git, want);
  const id = want.name ? slug(want.name) : slug(task);
  const folder = join(ownFolder(env), id);
  if (existsSync(folder)) throw new Oops(`You already have a case called ${id}. Give this one another --name, or delete ${folder}.`);

  const scratch = realpathSync(mkdtempSync(join(tmpdir(), `loop-factory-try-${process.pid}-`)));
  try {
    const start = join(scratch, 'start');
    const fixed = join(scratch, 'fixed');
    git.copyOut(from.start.sha, start);
    if (from.fixed.sha) git.copyOut(from.fixed.sha, fixed);
    else git.copyWorkingFiles(fixed);
    const changed = different(start, fixed);
    if (!changed.length) throw new Oops(`Nothing changed between ${from.start.words} and ${from.fixed.words}, so there is no fix to test against.`);
    const hidden = hideFiles({ changed, asked: want.hide || [], start, fixed, to: join(scratch, 'hidden') });
    if (changed.every((file) => hidden.includes(file))) throw new Oops('The fix only changed files that are hidden from the agent, so there would be nothing for it to do.');

    say(`\n  Before  ${from.start.words}`);
    say(`  After   ${from.fixed.words}`);
    if (hidden.length) say(`  Hidden  ${hidden.join(', ')}. The agent won't see ${hidden.length === 1 ? 'it' : 'them'}.`);
    say();
    await prove({ files: start, hidden: join(scratch, 'hidden'), want, env, scratch, should: 'fail', say });
    await prove({ files: fixed, hidden: join(scratch, 'hidden'), want, env, scratch, should: 'pass', say });

    mkdirSync(folder, { recursive: true, mode: 0o700 });
    cpSync(start, join(folder, 'start'), { recursive: true });
    if (hidden.length) cpSync(join(scratch, 'hidden'), join(folder, 'hidden'), { recursive: true });
    writeFileSync(join(folder, 'job.json'), `${JSON.stringify({
      title: want.name || (task.length > 70 ? `${task.slice(0, 69)}…` : task),
      task,
      check: want.check,
      ...(want.setup ? { setup: want.setup } : {}),
      set: 'own',
      start: from.start.sha,
      fixed: from.fixed.sha || 'uncommitted changes',
      saved: new Date().toISOString()
    }, null, 2)}\n`);
  } finally {
    rmSync(scratch, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }

  const files = filesIn(folder);
  const size = files.reduce((sum, file) => sum + statSync(join(folder, file)).size, 0);
  const mine = loadJobs('mine', env).length;
  say(`\n  ${ink.bold('Saved.')} ${folder}`);
  say(`\n  This case holds a copy of your code: ${files.length} files, ${size > 1e6 ? `${(size / 1e6).toFixed(1)} MB` : `${Math.ceil(size / 1000)} KB`}. Nothing was sent anywhere.`);
  say('  When you test a rule on it, that code goes to the agent you pick, the same as when');
  say('  you work on it yourself. The result page shows pieces of it too.');
  say(mine < RULES.fewestJobs
    ? `\n  You have ${mine} of your own. With fewer than ${RULES.fewestJobs}, use --cases all to add them to the shipped ones.\n`
    : `\n  You have ${mine} of your own. To use only those: loop-factory try "…" --cases mine\n`);
  return 0;
}

function readArgs(argv) {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        check: { type: 'string' }, setup: { type: 'string' }, start: { type: 'string' }, fixed: { type: 'string' },
        hide: { type: 'string', multiple: true }, name: { type: 'string' }, help: { type: 'boolean', short: 'h' }
      }
    });
    return { want: values, task: positionals.join(' ').trim() };
  } catch (error) {
    throw new Oops(`${error.message.split('. ')[0]}. See: loop-factory save-case --help`);
  }
}

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'case';

/** Reads from the project's git and never changes it, not even its index. */
function gitIn(cwd) {
  const run = (args, more = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], ...more });
  let root;
  try { root = realpathSync(run(['rev-parse', '--show-toplevel']).trim()); } catch { throw new Oops('This needs to run inside a git project.'); }
  const at = (args, more) => run(args, { cwd: root, ...more });
  const list = (args) => at(args).split('\0').filter(Boolean);
  return {
    dirty: () => at(['status', '--porcelain']).trim() !== '',
    find: (name) => { try { return at(['rev-parse', '--verify', '--quiet', `${name}^{commit}`]).trim(); } catch { return null; } },
    title: (sha) => at(['log', '-1', '--format=%h %s', sha]).trim(),
    copyOut(sha, to) {
      mkdirSync(to, { recursive: true });
      const env = { ...process.env, GIT_INDEX_FILE: `${to}.index` };
      at(['read-tree', sha], { env });
      at(['checkout-index', '-a', '-f', `--prefix=${to}/`], { env });
    },
    copyWorkingFiles(to) {
      for (const file of list(['ls-files', '-co', '--exclude-standard', '-z'])) {
        const source = join(root, file);
        if (!existsSync(source) || !statSync(source).isFile()) continue;
        mkdirSync(dirname(join(to, file)), { recursive: true });
        cpSync(source, join(to, file));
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
    cpSync(right, join(to, file));
    // A new test disappears from the start. An old test that changed stays there as it was.
    if (chosen.includes(file)) rmSync(join(start, file), { force: true });
  }
  return hidden;
}

/** Twice, because a check that changes its mind on the same files is no use. */
async function prove({ files, hidden, want, env, scratch, should, say }) {
  const which = should === 'fail' ? 'before the fix' : 'after the fix';
  for (const time of [1, 2]) {
    const copy = join(scratch, `${should}-${time}`);
    cpSync(files, copy, { recursive: true });
    if (want.setup) {
      const ready = await runCommand(want.setup, copy, env);
      if (ready.code !== 0) throw new Oops(`The set-up command failed ${which}: ${want.setup}\n\n${last(ready)}`);
    }
    if (existsSync(hidden)) cpSync(hidden, copy, { recursive: true });
    const result = await runCommand(want.check, copy, env);
    if ([126, 127].includes(result.code)) throw new Oops(`The check could not start: ${want.check}\n\n${last(result)}`);
    const passed = result.code === 0;
    if (passed === (should === 'pass')) continue;
    if (time === 2) throw new Oops(`Not saved. The check gave two different answers on the same files ${which}, so it can't be trusted.`);
    throw new Oops(should === 'fail'
      ? 'Not saved. The check already passes on the files from before the fix, so it would call every agent right. It needs a check that notices the problem.'
      : `Not saved. The check still fails after the fix.${want.setup ? '' : ' A fresh copy has no installed packages, so you may need --setup "npm ci".'}\n\n${last(result)}`);
  }
  say(`  The check ${should === 'fail' ? 'fails' : 'passes'} ${which}, twice.`);
}

const last = ({ text, errors }) => `${text}\n${errors}`.trim().split('\n').slice(-12).map((line) => `    ${line}`).join('\n');
