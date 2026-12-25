// `loop-factory try`: from a sentence to a page.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { AGENTS, installedAgents, whoPays } from './agents.mjs';
import { answerFrom, named } from './answer.mjs';
import { fingerprint, loadJobs, ownFolder } from './jobs.mjs';
import { makePlan, planHash, roundUp, soundPlan } from './plan.mjs';
import { runPlan, savePlan, STOP_FILE } from './session.mjs';
import { chanceToRuleOut, smallestEffect } from './math.mjs';
import { without } from './parts.mjs';
import { pageFor } from './page.mjs';
import { Oops } from './oops.mjs';
import { ink } from '../terminal.mjs';

export const TRY_HELP = `
Find out if a line in your agent's rules does anything.

  loop-factory try "Think step by step."              one line, or several in quotes
  loop-factory try old-rules.md new-rules.md          a whole rules file, before and after
  loop-factory try skill.md                           everything in one file, as one line

It gives the same small coding jobs to your agent three ways: without the line, with it,
and with a placebo of the same length. A program checks the work. Nothing is spent until
you say yes.

  --agent claude|codex   which agent (Claude Code if you have both)
  --model NAME           which model (a small one, because these jobs are small)
  --runs N               times each group does each job: 1, 2, 3 ...
  --rules FILE           test the line on top of this rules file
  --look-for TEXT        don't ask if the work is right, ask if this text is in it
  --cases WHICH          shipped, mine (from save-case), all, or a folder
  --jobs a,b,c           only these jobs
  --at-once N            agents running at the same time (4)
  --out FOLDER           where the result goes
  --yes                  start without asking
  --plan-only            write the plan and stop
  --plan FILE            run a plan written earlier
  --resume FOLDER        carry on with a test that was stopped
`;

const OPTIONS = {
  agent: { type: 'string' }, model: { type: 'string' }, runs: { type: 'string' }, rules: { type: 'string' },
  'look-for': { type: 'string' }, cases: { type: 'string', default: 'shipped' }, jobs: { type: 'string' },
  'at-once': { type: 'string', default: '4' }, out: { type: 'string' }, yes: { type: 'boolean', short: 'y' },
  'plan-only': { type: 'boolean' }, plan: { type: 'string' }, resume: { type: 'string' }, help: { type: 'boolean', short: 'h' }
};

export async function tryCommand(argv, { out = process.stdout, input = process.stdin, env = process.env } = {}) {
  const say = (text = '') => out.write(`${text}\n`);
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
  } catch (error) {
    throw new Oops(`${error.message.split('. ')[0]}. Put a line that starts with a dash after --, or run: loop-factory try --help`);
  }
  const { values: want, positionals } = parsed;
  if (want.help || (!positionals.length && !want.plan && !want.resume)) { say(TRY_HELP); return 0; }
  return startTest(want, positionals, { say, out, input, env });
}

/** Shows what it would do and what it costs, waits for the yes, and runs it. */
export async function startTest(want, positionals, { say, out, input, env }) {
  const ready = await prepare(want, positionals, env);
  let { plan, folder } = ready;
  const { jobs, agent, path } = ready;
  const payer = await whoPays(agent, path, env);
  if (payer.signedIn === false) throw new Oops(`${agent.name} is not signed in. Sign in first, then run this again.`);

  describe(say, { plan, agent, payer });
  if (want['plan-only']) {
    savePlan(folder, plan);
    say(`\nThe plan is in ${nice(join(folder, 'plan.json'))}. Nothing was run.`);
    say(`To run it: loop-factory try --plan ${nice(join(folder, 'plan.json'))}`);
    return 0;
  }
  if (!want.yes) {
    const size = await askSize({ plan, fixed: Boolean(want.runs || want.plan || want.resume), input, out });
    if (!size) { say('\nNothing was started.'); return 0; }
    if (size !== plan.runsPerJob) plan = ready.withRuns(size);
  }
  return runAndReport({ plan, jobs, agent, path, folder, say, out, env, cases: want.cases });
}

/** Works out what is being asked and turns it into a plan. Starts nothing. */
export async function prepare(want, positionals, env = process.env, keepIn = 'loop-factory-results') {
  if (want.resume || want.plan) return reopen(want, env);
  const installed = installedAgents(env);
  const found = want.agent ? installed.find((one) => one.agent.id === want.agent) : installed[0];
  if (want.agent && !AGENTS[want.agent]) throw new Oops(`--agent is claude or codex, not ${want.agent}.`);
  if (!found) {
    throw new Oops(want.agent
      ? `${AGENTS[want.agent].name} was not found on this computer.`
      : 'This needs Claude Code or Codex, and neither was found on this computer.');
  }
  boxedIn(found.agent, env);
  const jobs = pickJobs(want, env);
  const asked = want.trim ? { trim: want.trim } : readQuestion(positionals, want.rules);
  const options = {
    ...asked, agent: found.agent, model: want.model || found.agent.model, jobs,
    runsPerJob: wholeNumber(want.runs, '--runs', want.yes ? sizesFor(asked.trim)[1] : sizesFor(asked.trim)[0]), lookFor: want['look-for'] || null,
    alsoReads: found.agent.alsoReads(env),
    atOnce: wholeNumber(want['at-once'], '--at-once', 4)
  };
  const plan = makePlan(options);
  const folder = resolve(want.out || freeFolder(asked, keepIn));
  return {
    plan, jobs, agent: found.agent, path: found.path, folder,
    withRuns: (runsPerJob) => makePlan({ ...options, runsPerJob, seed: plan.seed, made: plan.made })
  };
}

/** An agent runs commands on its own here, so it only starts if those can be boxed in. */
function boxedIn(agent, env) {
  const missing = agent.missing(env);
  if (missing) throw new Oops(missing);
}

/** Opens a plan that was written before. It has to be exactly as it was, and so do its jobs. */
export function reopen(want, env, { needAgent = true } = {}) {
  const file = want.resume ? join(resolve(want.resume), 'plan.json') : resolve(want.plan);
  if (!existsSync(file)) throw new Oops(`There is no plan at ${nice(file)}.`);
  let plan = null;
  try { plan = JSON.parse(readFileSync(file, 'utf8')); } catch { /* said below */ }
  if (plan?.sha256 && planHash(plan) !== plan.sha256) throw new Oops(`${nice(file)} was changed after it was written, so its promise is void. Make a new plan.`);
  if (!soundPlan(plan)) throw new Oops(`${nice(file)} is not a plan this tool wrote.`);
  const agent = AGENTS[plan.agent];
  const found = installedAgents(env).find((one) => one.agent === agent);
  if (!found && needAgent) throw new Oops(`${agent?.name || plan.agent} was not found on this computer.`);
  if (needAgent) boxedIn(agent, env);
  const every = loadJobs(want.cases === 'shipped' ? 'all' : want.cases, env);
  const jobs = plan.jobs.map((planned) => {
    const named = every.filter((one) => one.id === planned.id); // one of yours can have the name of a shipped one
    const job = named.find((one) => fingerprint(one) === planned.sha256);
    if (!named.length) throw new Oops(`The plan needs the job ${planned.id}, and it isn't here. If it came from a folder of yours, add --cases and that folder.`);
    if (!job) throw new Oops(`The job ${planned.id} has changed since the plan was written. Make a new plan.`);
    if (planned.words !== undefined && !String(planned.words).startsWith(job.task)) throw new Oops(`The plan tells the agent something else than the job ${planned.id} does. Make a new plan.`);
    return job;
  });
  const folder = want.out ? resolve(want.out) : resolve(file, '..');
  return { plan, jobs, agent, path: found?.path, folder };
}

/** Seeing that something changed takes fewer runs than being fairly sure that nothing did. */
const sizesFor = (trim) => (trim ? [3, 4, 5] : [1, 2, 3]);

function pickJobs(want, env) {
  const all = loadJobs(want.cases, env);
  if (!all.length) {
    throw new Oops(want.cases === 'mine'
      ? `You have no saved cases yet. They go in ${nice(ownFolder(env))}. See: loop-factory save-case --help`
      : `No jobs found in ${want.cases}.`);
  }
  const twice = all.find((job, i) => all.findIndex((one) => one.id === job.id) !== i);
  if (twice) throw new Oops(`You have a case called ${twice.id}, and so does Loop Factory. Rename the folder ${twice.folder} first.`);
  if (!want.jobs) return all;
  const names = [...new Set(want.jobs.split(',').map((name) => name.trim()).filter(Boolean))];
  return names.map((name) => all.find((job) => job.id === name) || (() => { throw new Oops(`There is no job called ${name}.`); })());
}

const isFile = (path) => { try { return statSync(path).isFile(); } catch { return false; } };

function readQuestion(positionals, rulesPath) {
  const files = positionals.filter((word) => word.length < 1000 && isFile(word));
  const rules = rulesPath ? readRules(rulesPath) : null;
  if (positionals.length === 2 && files.length === 2 && !rules) {
    const [old, next] = files.map(readRules);
    if (old === next) throw new Oops('Those two files are the same.');
    return { rewrite: { old, new: next, names: files.map((file) => basename(file)) } };
  }
  const lines = positionals.map((word) => {
    if (files.includes(word)) return { text: readRules(word), from: nameOf(word) };
    if (/^[\w./\\-]+\.(md|txt|mdc)$/i.test(word)) throw new Oops(`There is no file called ${word}.`);
    return { text: word };
  });
  if (lines.some((line) => !line.text.trim())) throw new Oops('That line is empty.');
  return { lines, rules };
}

/** Every skill is called SKILL.md, so those are named after their folder too. */
const nameOf = (path) => (/^skill\.md$/i.test(basename(path)) ? join(basename(dirname(resolve(path))), basename(path)) : basename(path));

function readRules(path) {
  if (!isFile(path)) throw new Oops(`There is no file called ${path}.`);
  if (statSync(path).size > 200_000) throw new Oops(`${path} is too big to be a rules file.`);
  return readFileSync(path, 'utf8');
}

function wholeNumber(value, name, otherwise) {
  if (value === undefined) return otherwise;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 50) throw new Oops(`${name} needs a whole number from 1 to 50.`);
  return number;
}

function freeFolder({ lines, rewrite, trim }, keepIn) {
  const words = trim ? `trim ${trim.name.replace(/\.\w+$/, '')}` : rewrite ? rewrite.names.join(' ') : lines.map((line) => line.from || line.text).join(' ');
  const slug = words.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '') || 'test';
  let name = slug;
  for (let i = 2; existsSync(join(keepIn, name)); i += 1) name = `${slug}-${i}`;
  return join(keepIn, name);
}

export const nice = (path) => {
  const short = relative(process.cwd(), path);
  const text = short && !short.startsWith('..') ? short : path;
  return /\s/.test(text) ? `"${text}"` : text;
};

const clip = (text, width) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > width ? `${flat.slice(0, width - 1)}…` : flat;
};

/** A line is shown in quotes, a file by its name. */
const titled = ({ from, text }) => (from ? `${from}, ${text.split(/\s+/).filter(Boolean).length} words` : `“${clip(text, 90)}”`);

// ---- before the yes --------------------------------------------------------------------

export function describe(say, { plan, agent, payer }) {
  const tests = plan.groups.filter((group) => group.kind === 'line');
  const placebos = plan.groups.filter((group) => group.kind === 'placebo');
  say();
  if (plan.question === 'trim') {
    say(`  ${ink.bold(`Does ${plan.name} need ${plan.cut.length === 1 ? 'this' : `these ${plan.cut.length}`}?`)}`);
    for (const part of plan.cut) say(`  ${String(part.n).padStart(3)}  ${clip(part.text, 90)}`);
    say(`  ${ink.dim('The same jobs with the file as it is, without them, and with neutral words in their place.')}`);
  } else {
    if (plan.question === 'rewrite') say(`  ${ink.bold(plan.names.join('  to  '))}`);
    else for (const test of tests) say(`  ${ink.bold(titled(test))}`);
    say(`  ${ink.dim(`against nothing, and against a placebo of the same length: “${clip(placebos[0].text, 70)}”`)}`);
  }
  say();
  say(`  Agent    ${agent.name}, ${plan.model}`);
  say(`  Paid by  ${payer.words}`);
  say(`  Jobs     ${plan.jobs.length} small coding ${plan.jobs.length === 1 ? 'job' : 'jobs'}, each checked by a program${plan.measure.kind === 'look-for' ? `, looking for “${clip(plan.measure.text, 30)}”` : ''}`);
  const own = plan.jobs.filter((job) => job.set === 'own').length;
  if (own) say(`           ${own} of them saved by you. Their code goes to ${agent.name}, the same as when you work on it.`);
  if (plan.alsoReads) say(`  Note     ${agent.name} always reads your own ${plan.alsoReads.file} too (${plan.alsoReads.words} words), in every group.`);
}

const minutes = (runs, atOnce) => Math.max(1, Math.round((runs * 35) / atOnce / 60));

/** What a test of this size costs, and the smallest change it could notice. */
export function sizeInWords(plan, times) {
  const runs = plan.groups.length * plan.jobs.length * times;
  const tested = plan.groups.filter((group) => group.kind === 'line').length;
  const size = { jobs: plan.jobs.length, runsPerJob: times, tested };
  const start = `${runs} runs, about ${minutes(runs, plan.atOnce)} minutes.`;
  if (plan.question === 'trim') return `${start} If they do nothing, it can say so about ${Math.floor(chanceToRuleOut(size) * 10)} times in 10.`;
  return `${start} Notices a change of about ${roundUp(smallestEffect(size))} jobs in 100 or more.`;
}

async function askSize({ plan, fixed, input, out }) {
  if (!input.isTTY) {
    throw new Oops('Nobody is here to say yes. Add --yes if you mean it.');
  }
  out.write('\n');
  if (fixed) {
    out.write(`  ${sizeInWords(plan, plan.runsPerJob)}\n\n  Start? [y/N] `);
  } else {
    for (const times of sizesFor(plan.cut)) out.write(`  ${ink.bold(times)}  ${sizeInWords(plan, times)}\n`);
    out.write(`\n  ${plan.cut ? 'The other times' : 'Anything smaller than that, and'} it will tell you it couldn't tell.\n  Type ${sizesFor(plan.cut).join(', ').replace(/, (\d)$/, ' or $1')} to start. Anything else stops here: `);
  }
  const asker = createInterface({ input, output: out });
  try {
    const answer = (await asker.question('')).trim().toLowerCase();
    if (fixed) return /^y(es)?$/.test(answer) ? plan.runsPerJob : 0;
    return sizesFor(plan.cut).map(String).includes(answer) ? Number(answer) : 0;
  } finally {
    asker.close();
  }
}

// ---- the run ---------------------------------------------------------------------------

export async function runAndReport({ plan, jobs, agent, path, folder, say, out, env, cases, signal: given }) {
  if (existsSync(join(folder, STOP_FILE))) throw new Oops(`There is a file called ${STOP_FILE} in ${nice(folder)}. Delete it to carry on.`);
  const stop = new AbortController();
  const onSignal = () => {
    if (stop.signal.aborted) return;
    out.write('\n  Stopping the agents. What is finished is kept.\n');
    stop.abort();
  };
  given?.addEventListener('abort', onSignal, { once: true });
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  for (const name of signals) process.on(name, onSignal);
  savePlan(folder, plan);
  say(`\n  Going to ${nice(folder)}`);
  say(`  ${ink.dim(`Stop any time with Ctrl-C, or by making a file called ${STOP_FILE} in that folder.`)}`);
  say(`  ${ink.dim('The score stays hidden until the end. Stopping when it looks good is how people fool themselves.')}\n`);

  const started = Date.now();
  let fresh = 0;
  let result;
  try {
    result = await runPlan({
      plan, jobs, agent, path, folder, env, signal: stop.signal,
      onProgress: ({ run, finished, total }) => {
        fresh += run.counted ? 1 : 0;
        const left = fresh > 3 ? Math.ceil(((Date.now() - started) / fresh) * (total - finished) / 60_000) : null;
        const text = `  ${bar(finished / total)}  ${finished} of ${total} runs${left && finished < total ? `, about ${left} min left` : ''}`;
        if (out.isTTY) out.write(`\r${text}   `);
        else if (run.counted && (finished % 12 === 0 || finished === total)) say(text);
        if (!run.counted && run.problem !== 'crash') say(`\n  ${agent.name} said: ${run.text}`);
      }
    });
  } finally {
    for (const name of signals) process.off(name, onSignal);
  }
  if (out.isTTY) out.write('\n');
  const page = result.runs.some((run) => run.counted) ? writePage({ plan, runs: result.runs, ended: result.ended, folder, jobs }) : null;
  report(say, { plan, ...result, folder, page, cases });
  return result.ended === 'stopped' ? 130 : ['finished', 'too-easy'].includes(result.ended) ? 0 : 1;
}

export function writePage({ plan, runs, ended, folder, jobs }) {
  const file = join(folder, 'result.html');
  writeFileSync(file, pageFor({ plan, runs, ended, jobs }));
  return file;
}

const bar = (share) => `${'━'.repeat(Math.round(share * 24))}${ink.dim('─'.repeat(24 - Math.round(share * 24)))}`;

const ENDINGS = {
  stopped: 'You stopped it early, so this is from the runs that finished.',
  limit: 'Your plan hit its limit, so this is from the runs that finished.',
  'signed-out': 'The agent was signed out, so the test stopped.',
  model: 'The agent did not accept that model.',
  broken: 'Five runs in a row broke for reasons that have nothing to do with the line, so the test stopped.',
  'too-easy': 'Every group got nearly everything right in the first round, so the rest was not worth your money.'
};

export function report(say, { plan, runs, ended, folder, page, cases = 'shipped' }) {
  const result = answerFrom(plan, runs);
  say();
  if (!result.counted) say('  No run finished, so there is nothing to show.\n');
  else if (ENDINGS[ended]) say(`  ${ENDINGS[ended]}\n`);
  if (result.counted) {
    const { it, short, nothing } = named(plan);
    for (const answer of result.answers) {
      if (result.answers.length > 1) say(`  ${titled(answer.line)}`);
      say(`  ${ink.bold(answer.headline)}`);
      say(`  ${answer.because}`);
      if (answer.likely) say(`  ${answer.likely}`);
      const share = (rate) => `${String(Math.round(rate * 100)).padStart(3)}%`;
      say(`  ${ink.dim(`${nothing.replace(' it', '')} ${share(answer.rates.without)}   placebo ${share(answer.rates.placebo)}   with ${plan.question === 'trim' ? short : it} ${share(answer.rates.line)}`)}\n`);
    }
    if (plan.question === 'trim') sayTrim(say, { plan, folder, answer: result.answers[0] });
    say(`  The page: ${pathToFileURL(resolve(page)).href}`);
    say(`  ${ink.dim('It quotes the agent, and an agent can mention what it saw on your computer. Read it before you share it.')}`);
  }
  if (!['finished', 'too-easy'].includes(ended)) say(`  To carry on later: loop-factory try --resume ${nice(folder)}${['shipped', 'mine', 'all'].includes(cases) ? '' : ` --cases ${nice(resolve(cases))}`}`);
}

/** The shorter file is written next to the result. The person's own file is theirs to change. */
function sayTrim(say, { plan, folder, answer }) {
  for (const line of answer.careful) say(`  ${line}`);
  if (['same', 'hurt'].includes(answer.verdict)) {
    const shorter = join(folder, plan.name.replace(/(\.\w+)?$/, '.shorter$1'));
    const whole = plan.groups.find((group) => group.kind === 'line').rules;
    writeFileSync(shorter, without(whole, plan.cut));
    say(`\n  Your file was not touched. A copy without ${plan.cut.length === 1 ? 'it' : 'them'} is in ${nice(shorter)}`);
  }
  say();
}
