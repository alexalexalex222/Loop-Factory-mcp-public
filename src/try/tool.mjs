// `try` for an agent, over MCP. The agent can ask for a test and read the answer.
// It cannot say yes to the cost, see the score early, or stop the test: those are the person's.
import { spawn } from 'node:child_process';
import { closeSync, existsSync, openSync, readFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { whoPays } from './agents.mjs';
import { answerFrom } from './answer.mjs';
import { describe, prepare, reopen, sizeInWords } from './command.mjs';
import { LEASH } from './held.mjs';
import { Oops } from './oops.mjs';
import { readRuns, savePlan, STOP_FILE } from './session.mjs';

export const TRY_TOOLS = [
  {
    name: 'try',
    description: 'Find out whether a line in an agent\'s rules (CLAUDE.md, AGENTS.md, a skill) changes anything. Gives the same small coding jobs to Claude Code or Codex without the line, with it, and with a placebo of the same length, and checks the work with a program. It spends the person\'s own plan, so the person is asked first and only they can say yes. Returns an id for try_result.',
    inputSchema: {
      type: 'object',
      properties: {
        lines: { type: 'array', items: { type: 'string' }, description: 'the line to test, word for word. Several lines are each tested on their own.' },
        files: { type: 'array', items: { type: 'string' }, description: 'instead of lines: one rules or skill file to test as a whole, or two to compare, old first (.md, .mdc or .txt)' },
        rules: { type: 'string', description: 'a rules file to add the lines to, so they are tested on top of what is already there' },
        lookFor: { type: 'string', description: 'only for lines that ask for something visible: count jobs where this text is in the changed files, instead of jobs done right' },
        cases: { type: 'string', enum: ['shipped', 'mine', 'all'], description: 'the shipped jobs (default), the ones this person saved from their own projects, or both' },
        agent: { type: 'string', enum: ['claude', 'codex'] },
        model: { type: 'string', description: 'a small model is the default, because the jobs are small' }
      }
    }
  },
  {
    name: 'try_result',
    description: 'How a test started with try is going, and the answer once it is finished. Waits up to 45 seconds for the end. The score is not shown before the end, because stopping when it looks good is how people fool themselves.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } }
  }
];

const CLI = fileURLToPath(new URL('../cli.mjs', import.meta.url));
const A_DAY = 24 * 60 * 60;
const NOT_NOW = 'Do not start';
const WINDOWS = process.platform === 'win32';
// On Windows the person may paste this into cmd, PowerShell or Git Bash. Double quotes work in
// all three, and a plain `node` does too, where a quoted program path fails in PowerShell.
const NODE = WINDOWS ? 'node' : process.execPath;
const quoted = (text) => WINDOWS && /[^\w.-]/.test(text) ? `"${text}"` : (/^[\w@%+=:,./-]+$/.test(text) ? text : `'${text.replaceAll('\'', '\'\\\'\'')}'`);

export function createTryTools({ home, askPerson, env = process.env, waitMs = 45_000 }) {
  let running = null;
  let asking = false;

  return {
    async try(args) {
      if (running) throw new Oops(`A test is already running (${running.id}). One at a time, so they don't slow each other down.`);
      if (asking) throw new Oops('The person is still being asked about another test. Wait for that answer.');
      asking = true;
      try { return await propose(args); } finally { asking = false; }
    },

    async try_result({ id }) {
      if (!/^[a-z0-9-]{1,80}$/.test(String(id))) throw new Oops('That is not an id from try.');
      const folder = join(home, id);
      if (!existsSync(join(folder, 'plan.json'))) throw new Oops(`There is no test called ${id}.`);
      if (running?.id === id) await Promise.race([running.over, new Promise((done) => { setTimeout(done, waitMs).unref(); })]);
      return resultOf(folder, running?.id === id, env);
    }
  };

  async function propose(args) {
    const words = [...(args.lines || [])];
    for (const file of args.files || []) {
      if (!['.md', '.mdc', '.txt'].includes(extname(file).toLowerCase()) || !existsSync(file)) throw new Oops(`${file} is not a rules file that can be read. Give the full path of a .md, .mdc or .txt file.`);
      words.push(file);
    }
    if (!words.length) throw new Oops('Give the line to test, word for word, in lines.');
    const ready = await prepare({
      agent: args.agent, model: args.model, rules: args.rules, 'look-for': args.lookFor, cases: args.cases || 'shipped'
    }, words, env, home);
    const payer = await whoPays(ready.agent, ready.path, env);
    if (payer.signedIn === false) throw new Oops(`${ready.agent.name} is not signed in, so nothing can be tested with it.`);

    const about = [];
    describe((text = '') => about.push(text), { plan: ready.plan, agent: ready.agent, payer });
    const message = about.join('\n').trim();
    const sizes = [1, 2, 3].map((times) => sizeInWords(ready.plan, times));
    const answer = await askPerson({
      message: `Test this?\n\n${message}`,
      requestedSchema: {
        type: 'object',
        required: ['size'],
        properties: { size: { type: 'string', title: 'How big', enum: [...sizes, NOT_NOW], default: NOT_NOW } }
      }
    });
    const id = basename(ready.folder);
    if (!answer) {
      savePlan(ready.folder, ready.plan);
      return [
        'Nothing was started. This spends the person\'s plan, so only they can say yes, and this host has no way for a tool to ask them.',
        '', message, '',
        `Show them this command. It runs the test (${sizes[0]}) after asking them, and leaves the page in ${ready.folder}:`,
        '', `  ${quoted(NODE)} ${quoted(CLI)} try --plan ${quoted(join(ready.folder, 'plan.json'))}`, '',
        `When they have run it, read the answer with try_result, id "${id}".`
      ].join('\n');
    }
    const times = answer.action === 'accept' ? sizes.indexOf(answer.content?.size) + 1 : 0;
    if (!times) return 'The person said no, so nothing was started. Don\'t ask again unless they bring it up.';
    const plan = times === ready.plan.runsPerJob ? ready.plan : ready.withRuns(times);
    savePlan(ready.folder, plan);
    running = start(id, ready.folder, env, () => { running = null; });
    return [
      `Started: ${sizes[times - 1]}`,
      `Read it with try_result, id "${id}". Carry on with other work meanwhile, and don't tell the person a result before there is one.`,
      `The person can stop it by making a file called ${STOP_FILE} in ${ready.folder}. What is finished is kept.`
    ].join('\n');
  }
}

/** The test runs in a process of its own, on a leash: when this server ends, for any reason, so does it. */
function start(id, folder, env, whenOver) {
  const log = openSync(join(folder, 'log.txt'), 'a');
  const child = spawn(process.execPath, [LEASH, '--grace', '8', String(A_DAY), process.execPath, CLI, 'try', '--plan', join(folder, 'plan.json'), '--yes'], {
    stdio: ['ignore', log, log, 'pipe'], env, windowsHide: true
  });
  closeSync(log);
  const over = new Promise((done) => { child.on('close', done); child.on('error', done); }).then(whenOver);
  return { id, over };
}

function resultOf(folder, isRunning, env) {
  const { plan } = reopen({ plan: join(folder, 'plan.json'), cases: 'all' }, env, { needAgent: false });
  const runs = readRuns(folder);
  const finished = runs.filter((run) => run.counted).length;
  const progress = `${finished} of ${plan.runs} runs`;
  if (isRunning) return `Still running: ${progress}. The answer comes when it is finished.`;
  if (!finished) return 'This test has not been run yet, or no run finished.';
  const page = join(folder, 'result.html');
  const { answers } = answerFrom(plan, runs);
  return [
    finished < plan.runs ? `Ended after ${progress}, so this is from the runs that finished.` : `Finished: ${progress}, ${plan.model}.`,
    ...answers.flatMap((one) => [
      '', ...(answers.length > 1 ? [`"${one.lineText.trim().slice(0, 200)}"`] : []),
      one.headline, one.because, ...(one.likely ? [one.likely] : [])
    ]),
    '', existsSync(page) ? `The page, with every job and the actual work side by side: ${resolve(page)}` : ''
  ].join('\n').trim();
}
