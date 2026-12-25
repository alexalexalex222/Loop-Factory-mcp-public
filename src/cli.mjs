#!/usr/bin/env node
// loop-factory: one door to everything in this repository.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ink } from './terminal.mjs';
import { Oops } from './try/oops.mjs';

const HELP = `
${ink.bold('Loop Factory')}  Find out if a line in your agent's rules does anything.

  loop-factory try "Think step by step."    test a line, or a whole rules file
  loop-factory trim CLAUDE.md               find out which of your rules could go
  loop-factory save-case "what you asked"   keep a job from your own project to test on
                                            (--from-history makes them from old fixes)
  loop-factory cases                        list the test jobs
  loop-factory recheck FOLDER               check a finished test again, without a model

  loop-factory dashboard                    the approval desk for longer campaigns
  loop-factory run --config FILE            run a campaign
  loop-factory mcp                          the rule test for your agent, over MCP
                                            (--factory adds the campaign tools)

Add --help after any of them to read more.
`;

// These three start a separate program, so their help lives here.
const MORE = {
  dashboard: `
Opens the approval desk on this computer. It lists the campaigns, shows what a proposed
change did in its test, and takes your Approve or Deny. One button stops everything.

  loop-factory dashboard

  --port N       where to listen (8787)
  --home FOLDER  which saved state to show
`,
  run: `
Runs a campaign: agents propose changes to a workflow, each change is tested against the
locked original and a placebo, and the ones that pass wait for you at the dashboard.

  SUPER_LOOP_ALLOW_EXEC=1 loop-factory run --config examples/campaign.json --stop-file ./STOP

It starts real agents on your plan or key, over and over, until you stop it. That is why it
needs SUPER_LOOP_ALLOW_EXEC=1. Create the stop file to end it.

  --config FILE     what to work on (required). The repository has a small one to copy
  --stop-file FILE  it stops when this file appears
  --max-batches N   stop after this many rounds
  --run-id NAME     carry on with, or name, one campaign
  --home FOLDER     where its state is kept
`,
  mcp: `
Lets your agent start a rule test and read the result. Add it to Claude Code with:

  claude mcp add loop-factory -- npx -y github:alexalexalex222/Loop-Factory-mcp-public mcp

  --factory      also give the agent the campaign tools
`
};

const COMMANDS = {
  try: async (argv) => (await import('./try/command.mjs')).tryCommand(argv),
  trim: async (argv) => (await import('./try/trim.mjs')).trimCommand(argv),
  'save-case': async (argv) => (await import('./try/save-case.mjs')).saveCase(argv),
  cases: async (argv) => (await import('./try/cases.mjs')).listCases(argv),
  recheck: async (argv) => (await import('./try/recheck.mjs')).recheckCommand(argv),
  dashboard: (argv) => program('../scripts/dashboard-server.mjs', argv),
  run: (argv) => program('../scripts/run-campaign.mjs', argv),
  mcp: (argv) => program('./server.mjs', argv.includes('--factory') ? [] : ['--try-only'])
};

function program(file, argv) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), ...argv], { stdio: 'inherit' });
    for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(name, () => child.kill(name));
    child.on('close', (code) => resolve(code ?? 1));
  });
}

const [name, ...argv] = process.argv.slice(2);
if (!name || ['help', '--help', '-h'].includes(name)) {
  console.log(HELP);
} else if (['--version', '-v'].includes(name)) {
  const { default: { version } } = await import('../package.json', { with: { type: 'json' } });
  console.log(version);
} else if (!COMMANDS[name]) {
  console.error(`There is no command called ${name}.${/\s/.test(name) ? ' Did you mean: loop-factory try "…"' : ''}\n${HELP}`);
  process.exitCode = 1;
} else if (MORE[name] && argv.some((word) => word === '--help' || word === '-h')) {
  console.log(MORE[name]);
} else {
  try {
    process.exitCode = await COMMANDS[name](argv);
  } catch (error) {
    if (!(error instanceof Oops)) throw error;
    console.error(`\n  ${error.message}\n`);
    process.exitCode = 1;
  }
}
