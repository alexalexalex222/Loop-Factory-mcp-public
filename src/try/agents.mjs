// The two agents `try` can drive, and how to read what they did.
//
// Both are started clean: only the job's own folder, no plugins, no skills, no MCP
// servers, no network for the commands they run, and writing boxed in to the job folder.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, isAbsolute } from 'node:path';
import { buildProcessLaunch } from '../process-launch.mjs';
import { findCommand } from '../find-command.mjs';

/** secret: folders with the answers in them, which the agent must not read. */
const claudeSettings = (secret) => ({
  permissions: { deny: process.platform === 'win32' ? [] : secret.map((folder) => `Read(/${folder}/**)`) }, // two slashes mean a full path
  sandbox: {
    enabled: true,
    failIfUnavailable: true,
    autoAllowBashIfSandboxed: true,
    allowUnsandboxedCommands: false,
    network: { allowedDomains: [] },
    filesystem: { denyRead: secret }
  }
});

export const CODEX_OFF = [
  'apps', 'plugins', 'hooks', 'memories', 'goals', 'image_generation',
  'computer_use', 'browser_use', 'in_app_browser'
];

export const AGENTS = Object.freeze({
  claude: {
    id: 'claude',
    name: 'Claude Code',
    command: 'claude',
    rulesFile: 'CLAUDE.md',
    model: 'claude-haiku-5-5',
    args: ({ model, effort, scratch, secret = [] }) => {
      const settings = join(scratch, 'settings.json');
      writeFileSync(settings, JSON.stringify(claudeSettings(secret)));
      return [
        '-p', '--output-format', 'stream-json', '--verbose', '--model', model,
        ...(effort ? ['--effort', effort] : []),
        '--setting-sources', 'project', '--settings', settings, '--strict-mcp-config',
        '--tools', 'Bash,Read,Edit,Write,Glob,Grep', '--disable-slash-commands',
        '--permission-mode', 'acceptEdits', '--no-session-persistence'
      ];
    },
    keepsOut: true, // of the folders in `secret`
    missing: claudeMissing,
    read: readClaude,
    payer: claudePayer,
    alsoReads: () => null
  },
  codex: {
    id: 'codex',
    name: 'Codex',
    command: 'codex',
    rulesFile: 'AGENTS.md',
    model: 'gpt-6-luna',
    args: ({ model, effort, work }) => [
      'exec', '-m', model, ...(effort ? ['-c', `model_reasoning_effort="${effort}"`] : []), '--json', '--skip-git-repo-check', '--ephemeral',
      '--ignore-user-config', '--ignore-rules', '-s', 'workspace-write',
      '-c', 'project_doc_max_bytes=1000000', // or a line at the end of a long rules file is never read
      ...CODEX_OFF.flatMap((feature) => ['-c', `features.${feature}=false`]),
      '--color', 'never', '-C', work, '-'
    ],
    missing: () => null,
    read: readCodex,
    payer: codexPayer,
    // Codex reads the person's own global rules file on every run and has no switch for it.
    alsoReads: (env = process.env) => {
      const home = env.CODEX_HOME || join(env.HOME || homedir(), '.codex');
      for (const name of ['AGENTS.override.md', 'AGENTS.md']) {
        const file = join(home, name);
        if (!existsSync(file)) continue;
        const words = readFileSync(file, 'utf8').split(/\s+/).filter(Boolean).length;
        if (words) return { file: `~/.codex/${name}`, words };
      }
      return null;
    }
  }
});

/** Which of the two is installed. Claude Code first when both are. */
export function installedAgents(env = process.env) {
  return Object.values(AGENTS)
    .map((agent) => ({ agent, path: findCommand(agent.command, env) }))
    .filter((found) => found.path);
}

// Marks a terminal session leaves behind for its own children. An agent started from
// inside another agent must not think it is part of that conversation.
const KEEP = /^(CLAUDE_CONFIG_DIR|CLAUDE_CODE_OAUTH_TOKEN|CLAUDE_CODE_USE_\w+|CLAUDE_CODE_SKIP_\w+_AUTH|CLAUDE_CODE_API_KEY_HELPER_TTL_MS|CLAUDE_CODE_GIT_BASH_PATH)$/;

export function agentEnv(env, scratch) {
  const clean = {};
  for (const [name, value] of Object.entries(env)) {
    if (/^CLAUDE/.test(name) && !KEEP.test(name)) continue;
    if (name === 'NODE_TEST_CONTEXT' || name === 'NODE_OPTIONS' || /^npm_/i.test(name)) continue;
    clean[name] = value;
  }
  clean.CLAUDE_CODE_DISABLE_AUTO_MEMORY = '1';
  clean.TMPDIR = scratch;
  return clean;
}

/** Whose money this is, in words. Asks the agent itself; no account name is kept or shown. */
export async function whoPays(agent, path, env = process.env) {
  try {
    return await agent.payer(path, env);
  } catch {
    return { signedIn: null, words: `whatever ${agent.name} is signed in with` };
  }
}

/** What Claude Code still needs before it can box in the commands it runs, or null. */
function claudeMissing(env, platform = process.platform) {
  if (platform === 'win32' && !env.LOOP_FACTORY_PATH_ONLY) return 'On Windows, Claude Code can only box in the commands it runs inside WSL2. Run this in WSL2, or with --agent codex.';
  const absent = platform === 'linux' ? ['bwrap', 'socat'].filter((name) => !findCommand(name, env)) : [];
  return absent.length ? `Claude Code needs ${absent.join(' and ')} to box in the commands it runs. For example: sudo apt install bubblewrap socat` : null;
}

async function claudePayer(path, env) {
  // With -p Claude Code uses these first, whatever else it is signed in with.
  if (env.CLAUDE_CODE_USE_BEDROCK || env.CLAUDE_CODE_USE_VERTEX) return { signedIn: true, plan: false, words: 'your cloud account, billed by use' };
  if (env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN) return { signedIn: true, plan: false, words: 'the Anthropic API key in your environment, billed by use' };
  const status = JSON.parse(await ask(path, ['auth', 'status'], env));
  if (!status.loggedIn) return { signedIn: false, words: 'nobody yet: Claude Code is not signed in' };
  if (status.subscriptionType) return { signedIn: true, plan: true, words: `your Claude ${capital(status.subscriptionType)} plan` };
  return { signedIn: true, plan: false, words: 'your Anthropic API key, billed by use' };
}

async function codexPayer(path, env) {
  if (env.CODEX_API_KEY) return { signedIn: true, plan: false, words: 'the OpenAI API key in your environment, billed by use' };
  const status = await ask(path, ['login', 'status'], env);
  if (/chatgpt/i.test(status)) return { signedIn: true, plan: true, words: 'your ChatGPT plan' };
  if (/api key/i.test(status)) return { signedIn: true, plan: false, words: 'your OpenAI API key, billed by use' };
  return { signedIn: false, words: 'nobody yet: Codex is not signed in' };
}

const capital = (word) => word[0].toUpperCase() + word.slice(1);

function ask(path, args, env) {
  const launch = buildProcessLaunch({ binPath: path, args, env });
  return new Promise((resolve, reject) => {
    execFile(launch.file, launch.args, {
      env: agentEnv(env, env.TMPDIR || '/tmp'), timeout: 20_000, windowsHide: true,
      windowsVerbatimArguments: launch.windowsVerbatimArguments
    }, (error, stdout, stderr) => {
      const said = `${stdout}${stdout.trim() ? '' : stderr}`;
      if (said.trim()) resolve(said);
      else reject(error || new Error('no answer'));
    });
  });
}

// ---- reading what an agent did ---------------------------------------------------------

const lines = (text) => text.split('\n').flatMap((line) => {
  if (!line.trim()) return [];
  try { return [JSON.parse(line)]; } catch { return []; }
});

function readClaude(stdout, work) {
  const seen = { steps: [], said: '', model: null, tokens: null, cost: null, finished: false, problem: null };
  for (const event of lines(stdout)) {
    if (event.type === 'system' && event.subtype === 'init') seen.model = event.model || null;
    if (event.type === 'assistant') {
      for (const part of event.message?.content || []) {
        if (part.type === 'tool_use') seen.steps.push(claudeStep(part, work));
      }
    }
    if (event.type === 'result') {
      seen.said = String(event.result || '');
      seen.cost = typeof event.total_cost_usd === 'number' ? event.total_cost_usd : null;
      seen.tokens = tally(event.usage, ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens'], 'output_tokens');
      seen.finished = !event.is_error;
      if (event.is_error) seen.problem = problemIn(seen.said || event.subtype || 'error');
    }
  }
  return seen;
}

function claudeStep({ name, input = {} }, work) {
  const file = inside(input.file_path || input.path, work);
  if (name === 'Bash') return { did: 'ran', what: tidy(input.command, work) };
  if (name === 'Read') return { did: 'read', what: file };
  if (name === 'Write') return { did: 'wrote', what: file };
  if (name === 'Edit') return { did: 'edited', what: file };
  if (name === 'Grep' || name === 'Glob') return { did: 'searched for', what: String(input.pattern || '') };
  return { did: 'used', what: name };
}

function readCodex(stdout, work) {
  const seen = { steps: [], said: '', model: null, tokens: null, cost: null, finished: false, problem: null };
  for (const event of lines(stdout)) {
    const item = event.item;
    if (event.type === 'item.completed' && item) {
      if (item.type === 'agent_message') seen.said = String(item.text || '');
      if (item.type === 'command_execution') seen.steps.push({ did: 'ran', what: tidy(shellless(item.command), work) });
      if (item.type === 'file_change') {
        for (const change of item.changes || []) {
          seen.steps.push({ did: change.kind === 'add' ? 'wrote' : change.kind === 'delete' ? 'removed' : 'edited', what: inside(change.path, work) });
        }
      }
    }
    if (event.type === 'turn.completed') {
      seen.finished = true;
      seen.tokens = tally(event.usage, ['input_tokens'], 'output_tokens');
    }
    if (event.type === 'turn.failed' || event.type === 'error') {
      const message = String(event.error?.message || event.message || 'error');
      if (event.type === 'turn.failed' || !seen.finished) seen.problem = problemIn(message);
      if (event.type === 'turn.failed') seen.finished = false;
    }
  }
  if (seen.finished) seen.problem = null;
  return seen;
}

/** Codex runs everything through a login shell. Show the command a person would type. */
function shellless(command) {
  const match = /^\S*\/?(?:ba|z)?sh -l?c (['"])([\s\S]*)\1$/.exec(String(command || ''));
  return match ? match[2].replaceAll(`'"'"'`, "'").replaceAll('\\"', '"') : String(command || '');
}

function tally(usage, reads, writes) {
  if (!usage) return null;
  const read = reads.reduce((sum, key) => sum + (Number(usage[key]) || 0), 0);
  const written = Number(usage[writes]) || 0;
  return { read, written };
}

function inside(path, work) {
  if (!path) return '.';
  const short = isAbsolute(path) ? relative(real(work), real(path)) : path;
  return (short || '.').replaceAll('\\', '/');
}

const real = (path) => String(path).replace(/^\/private(?=\/(var|tmp)\/)/, '');
const tidy = (text, work) => String(text || '')
  .replaceAll(work, '.').replaceAll(real(work), '.').replace(/\s+/g, ' ').trim().slice(0, 300);

/**
 * Trouble that has nothing to do with the job. These runs are set aside, not counted as
 * failures, and the first two stop the whole test because every next run would hit them.
 */
export function problemIn(message) {
  const text = String(message).replace(/\s+/g, ' ').trim().slice(0, 300);
  if (/hit your .*limit|usage limit|rate.?limit|limit reached|quota|too many requests|\b429\b/i.test(text)) return { kind: 'limit', text };
  if (/not logged in|\/login|unauthorized|invalid api key|authentication|\b401\b/i.test(text)) return { kind: 'signed-out', text };
  if (/model.*(not (found|exist|supported|available)|does not exist|invalid)|issue with the selected model|unknown model/i.test(text)) return { kind: 'model', text };
  return { kind: 'crash', text };
}
