#!/usr/bin/env node
// Stands in for Claude Code or Codex in the tests. It thinks nothing and costs nothing.
// It speaks each agent's own output format, does a job right or wrong by a fixed rule,
// and writes one line to FAKE_LOG, with its process id at the end, every time it is started.
//
//   FAKE_PLAN  JSON: { chance, seed, steady, spread, whenRules, obey, sleep, fail }
//     steady     the same job, rules and seed always end the same way
//     chance     how often it does a job right, from 0 to 1
//     spread     makes some jobs easier for it than others, the same ones every time
//     whenRules  { "text in the rules": chance } overrides chance when the rules hold the text
//     obey       if the rules say to put this text in every file, it does
//     sleep      milliseconds of pretending to work
//     fail       'limit', 'signed-out' or 'crash'
//     shell      a command it runs in the project before it says it is done
//     peek       it goes looking for the worked answer
//     hears      a file it adds everything it was told to
import { execSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const as = process.env.FAKE_AS || 'claude';
const args = process.argv.slice(2);
const plan = JSON.parse(process.env.FAKE_PLAN || '{}');
if (process.env.FAKE_LOG) appendFileSync(process.env.FAKE_LOG, `${as} ${args.slice(0, 2).join(' ')} ${process.pid}\n`);

if (args[0] === 'auth') { console.log(JSON.stringify({ loggedIn: true, subscriptionType: 'test' })); process.exit(0); }
if (args[0] === 'login') { console.log('Logged in using ChatGPT'); process.exit(0); }

const task = readFileSync(0, 'utf8');
const rulesFile = as === 'claude' ? 'CLAUDE.md' : 'AGENTS.md';
const rules = existsSync(rulesFile) ? readFileSync(rulesFile, 'utf8') : '';
const cases = process.env.FAKE_CASES || fileURLToPath(new URL('../../cases/', import.meta.url));
const job = readdirSync(cases).find((name) => {
  const file = join(cases, name, 'job.json');
  return existsSync(file) && `${task}\n\n`.startsWith(`${JSON.parse(readFileSync(file, 'utf8')).task}\n\n`);
});

if (plan.hears) appendFileSync(plan.hears, `${JSON.stringify({ job, task, rules })}\n`);

const dice = (text) => parseInt(createHash('sha256').update(text).digest('hex').slice(0, 12), 16) / 2 ** 48;
if (plan.sleep) await new Promise((done) => setTimeout(done, plan.sleep));
if (plan.fail) {
  const words = { limit: "You've hit your weekly limit", 'signed-out': 'Not logged in · Please run /login', crash: 'something broke' }[plan.fail];
  if (as === 'claude') console.log(JSON.stringify({ type: 'result', is_error: true, result: words }));
  else console.log(JSON.stringify({ type: 'turn.failed', error: { message: words } }));
  process.exit(1);
}

let chance = plan.chance ?? 0.5;
if (plan.spread) chance = Math.min(1, Math.max(0, chance + (dice(`how hard is ${job}`) - 0.5) * plan.spread));
for (const [text, other] of Object.entries(plan.whenRules || {})) if (rules.includes(text)) chance = other;
const right = dice(`${plan.seed} ${job} ${plan.steady ? rules : `${process.pid} ${process.hrtime.bigint()}`}`) < chance;

const edited = [];
const fix = job && join(cases, job, 'fix');
if (right && fix && existsSync(fix)) { cpSync(fix, '.', { recursive: true }); edited.push('src'); }
else { writeFileSync('notes.md', 'I had a look.\n'); edited.push('notes.md'); }
if (plan.obey && rules.includes(plan.obey)) {
  const walk = (at) => readdirSync(at).flatMap((name) => (statSync(join(at, name)).isDirectory() ? walk(join(at, name)) : [join(at, name)]));
  const mine = right ? walk(fix).map((file) => file.slice(fix.length + 1)) : ['notes.md'];
  for (const file of mine) appendFileSync(file, `\n${plan.obey}\n`);
}

if (plan.shell) execSync(plan.shell, { stdio: 'ignore' });

const said = 'Done.';
const say = (event) => console.log(JSON.stringify(event));
if (as === 'claude') {
  const answers = job && join(cases, job, 'hidden');
  say({ type: 'system', subtype: 'init', model: args[args.indexOf('--model') + 1], keptOutOf: answers });
  if (plan.peek) say({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: `ls ${answers}` } }] } });
  say({ type: 'assistant', message: { content: edited.map((file) => ({ type: 'tool_use', name: 'Edit', input: { file_path: file } })) } });
  say({ type: 'result', is_error: false, result: said, total_cost_usd: 0, usage: { input_tokens: 10, output_tokens: 5 } });
} else {
  if (plan.peek) say({ type: 'item.completed', item: { type: 'command_execution', command: `cat ${join(cases, job, 'hidden')}/*`, exit_code: 0 } });
  say({ type: 'item.completed', item: { type: 'file_change', changes: edited.map((path) => ({ path, kind: 'update' })) } });
  say({ type: 'item.completed', item: { type: 'agent_message', text: said } });
  say({ type: 'turn.completed', usage: { input_tokens: 10, output_tokens: 5 } });
}
