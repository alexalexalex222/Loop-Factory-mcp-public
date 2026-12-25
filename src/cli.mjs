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

const HELP_FOR = {
  dashboard: `
The approval desk, on this computer only.

  loop-factory dashboard            open http://127.0.0.1:8787

It lists every campaign, shows what waits for your yes or no, and has one button that stops
everything. Only this page can approve something. A model can't.

  --port N      another port
  --home DIR    where the campaigns are kept
`,
  run: `
Run a campaign: find a workflow, try changes to it, and measure them. For days, if you let it.

  SUPER_LOOP_ALLOW_EXEC=1 loop-factory run --config examples/campaign.json --max-batches 5

It starts real agents on your plan and doesn't stop by itself, so it needs that setting. Stop
it with Ctrl-C, the Stop button on the dashboard, or a stop file. docs/the-factory.md
says what goes in the config.

  --config FILE        what to work on
  --max-batches N      stop after this many rounds of tests
  --stop-file PATH     stop when this file exists
  --run-id NAME        carry on with this campaign
  --home DIR           where campaigns are kept
  --no-dashboard       don't open the dashboard next to it
`,
  mcp: `
Lets your agent run the rule test for you. It asks you before it spends anything.

  loop-factory mcp              the server itself. Your agent starts it, not you:

  claude mcp add loop-factory -- npx -y github:alexalexalex222/Loop-Factory-mcp-public mcp
  codex mcp add loop-factory -- npx -y github:alexalexalex222/Loop-Factory-mcp-public mcp

  --factory     add the campaign tools as well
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

// `loop-factory cases | head` closes the pipe before we are done. That is not a crash.
process.stdout.on('error', (error) => { if (error.code !== 'EPIPE') throw error; process.exit(0); });

const [name, ...argv] = process.argv.slice(2);
if (!name || ['help', '--help', '-h'].includes(name)) {
  console.log(HELP);
} else if (['--version', '-v'].includes(name)) {
  const { default: { version } } = await import('../package.json', { with: { type: 'json' } });
  console.log(version);
} else if (HELP_FOR[name] && argv.some((word) => ['--help', '-h'].includes(word))) {
  console.log(HELP_FOR[name]);
} else if (!COMMANDS[name]) {
  console.error(`There is no command called ${name}.${/\s/.test(name) ? ' Did you mean: loop-factory try "…"' : ''}\n${HELP}`);
  process.exitCode = 1;
} else {
  try {
    process.exitCode = await COMMANDS[name](argv);
  } catch (error) {
    if (!(error instanceof Oops)) throw error;
    console.error(`\n  ${error.message}\n`);
    process.exitCode = 1;
  }
}
