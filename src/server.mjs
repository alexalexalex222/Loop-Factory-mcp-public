#!/usr/bin/env node
// The MCP server: JSON-RPC over stdin and stdout, one message a line, no dependencies.
//
//   node src/server.mjs              the rule test and the whole factory
//   node src/server.mjs --try-only   just the rule test, two tools
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.mjs';
import { createEngine } from './engine.mjs';
import { verifyAllLoops } from './loops.mjs';
import { resolveStateHome } from './state-home.mjs';
import { TOOL_SPECS } from './tools.mjs';
import { createTryTools, TRY_TOOLS } from './try/tool.mjs';
import { isMainModule } from './util.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

const ABOUT_TRY = 'try finds out whether a line in an agent\'s rules changes anything: the same small coding jobs without the line, with it, and with a placebo of the same length, checked by a program. It spends the person\'s own plan, so it starts only when the person says yes themselves.';
const ABOUT_FACTORY = 'The other tools run the factory: longer campaigns that test changes to a loop against a locked baseline. Begin with initialize_loop_run. The factory keeps the state, does the measuring from saved files, and decides what counts as progress. A winner waits for a person on the dashboard, and only the person can stop a campaign.';

export function buildServer({ home, env = process.env, platform = process.platform } = {}) {
  const { homeDir, source } = resolveStateHome(ROOT, { home, env, platform });
  const store = createStore(homeDir);
  return { store, engine: createEngine(store), homeDir, stateHomeSource: source };
}

/**
 * Answers one message. Returns the reply, a promise of it, or null when none is due.
 * engine is null when only the rule test is served.
 */
export function handleMessage(engine, message, tryTools = null) {
  if (!message || typeof message !== 'object' || Array.isArray(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return { jsonrpc: '2.0', id: message?.id ?? null, error: { code: -32600, message: 'invalid request' } };
  }
  const { id = null, method, params } = message;
  const reply = (result) => (id === null ? null : { jsonrpc: '2.0', id, result });
  const fail = (code, text) => (id === null ? null : { jsonrpc: '2.0', id, error: { code, message: text } });
  const tools = [...(tryTools ? TRY_TOOLS : []), ...(engine ? TOOL_SPECS : [])];

  switch (method) {
    case 'initialize':
      return reply({
        protocolVersion: PROTOCOLS.includes(params?.protocolVersion) ? params.protocolVersion : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'loop-factory', version },
        instructions: [tryTools && ABOUT_TRY, engine && ABOUT_FACTORY].filter(Boolean).join('\n\n')
      });
    case 'initialized':
    case 'notifications/initialized':
      return null;
    case 'ping':
    case 'logging/setLevel':
      return reply({});
    case 'tools/list':
      return reply({ tools });
    case 'prompts/list':
      return reply({ prompts: [] });
    case 'resources/list':
      return reply({ resources: [] });
    case 'resources/templates/list':
      return reply({ resourceTemplates: [] });
    case 'tools/call': {
      const name = params?.name;
      const args = params?.arguments ?? {};
      // Only names on the list are ever called. The engine is an ordinary object, and
      // asking it for `constructor` or a private helper must get nowhere.
      if (!tools.some((tool) => tool.name === name)) return fail(-32601, `unknown tool: ${name}`);
      if (typeof args !== 'object' || Array.isArray(args)) return fail(-32602, 'arguments must be an object');
      const broken = (error) => reply({ content: [{ type: 'text', text: `${name}: ${error.message}` }], isError: true });
      const finished = (result) => reply({ content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result, null, 2) }], isError: false });
      try {
        // A refusal by the factory (status BLOCKED) is an answer, not an error.
        if (TRY_TOOLS.some((tool) => tool.name === name)) return tryTools[name](args).then(finished, broken);
        return finished(engine[name](args));
      } catch (error) {
        return broken(error);
      }
    }
    default:
      return fail(-32601, `method not found: ${method}`);
  }
}

export function startStdioServer({ tryOnly = false } = {}) {
  const { homeDir, source } = resolveStateHome(ROOT);
  let engine = null;
  if (!tryOnly) {
    ({ engine } = buildServer());
    try {
      verifyAllLoops(); // refuses to start if a bundled loop was changed
    } catch (error) {
      process.stderr.write(`[loop-factory] ${error.message}\n`);
      process.exit(1);
    }
  }

  const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);
  const asked = new Map(); // questions this server put to the host, waiting for an answer
  let canAsk = false;
  const ask = (method, params) => new Promise((resolve, reject) => {
    const id = `ask-${asked.size + 1}-${Date.now()}`;
    asked.set(id, { resolve, reject });
    send({ jsonrpc: '2.0', id, method, params });
  });
  const tryTools = createTryTools({ home: join(homeDir, 'tries'), askPerson: (params) => (canAsk ? ask('elicitation/create', params) : null) });

  let rest = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', async (chunk) => {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop();
    for (const line of lines.filter((one) => one.trim())) {
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } });
        continue;
      }
      if (message?.method === undefined && asked.has(message?.id)) {
        const { resolve, reject } = asked.get(message.id);
        asked.delete(message.id);
        if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
        continue;
      }
      if (message?.method === 'initialize') canAsk = Boolean(message.params?.capabilities?.elicitation);
      Promise.resolve(handleMessage(engine, message, tryTools)).then((reply) => { if (reply) send(reply); });
    }
  });
  // When the host goes, so does everything this server started.
  process.stdin.on('end', () => process.exit(0));
  process.stderr.write(`[loop-factory] ready, ${tryOnly ? 'rule test only' : 'rule test and factory'}, state in ${homeDir} (${source})\n`);
}

if (isMainModule(import.meta.url)) startStdioServer({ tryOnly: process.argv.includes('--try-only') });

export { TOOL_SPECS };
