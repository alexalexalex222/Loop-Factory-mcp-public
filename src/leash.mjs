// Holds one agent, and never lets it outlive the command that asked for it.
//
//   node leash.mjs [--stop <file>]... <seconds> <program> [arguments...]
//
// The parent keeps a pipe open on file descriptor 3. When that pipe closes, for any
// reason (Ctrl-C, a closed terminal, a crash, kill -9), the agent and everything it
// started are ended. The same happens when the time is up or the agent is finished,
// so a dev server it left running goes too. And when one of the stop files appears.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { Socket } from 'node:net';

const TIME_IS_UP = 124;
const CALLED_OFF = 130;
const windows = process.platform === 'win32';
const words = process.argv.slice(2);
const stopFiles = [];
while (words[0] === '--stop') stopFiles.push(words.splice(0, 2)[1]);
const [seconds, program, ...args] = words;

const agent = spawn(program, args, {
  stdio: ['inherit', 'inherit', 'inherit'],
  detached: !windows, // its own process group, so the whole family can be ended at once
  windowsHide: true,
  windowsVerbatimArguments: process.env.LOOP_FACTORY_VERBATIM === '1'
});

let ending = null;
function end(code) {
  if (ending !== null) return;
  ending = code;
  signalFamily('SIGTERM');
  setTimeout(() => { signalFamily('SIGKILL'); process.exit(code); }, 1500);
}

function signalFamily(signal) {
  if (!agent.pid) return;
  if (windows) {
    spawnSync('taskkill', ['/pid', String(agent.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
    return;
  }
  try { process.kill(-agent.pid, signal); } catch { /* already gone */ }
}

agent.on('error', (error) => { process.stderr.write(`could not start ${program}: ${error.message}\n`); process.exit(127); });
agent.on('exit', (code) => {
  if (ending !== null) return;
  signalFamily('SIGKILL');
  process.exit(code ?? 1);
});

const parent = new Socket({ fd: 3, readable: true, writable: false });
parent.on('close', () => end(CALLED_OFF));
parent.on('error', () => end(CALLED_OFF));
parent.resume();
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => end(CALLED_OFF));
setTimeout(() => end(TIME_IS_UP), Number(seconds) * 1000);
if (stopFiles.length) setInterval(() => { if (stopFiles.some((file) => existsSync(file))) end(CALLED_OFF); }, 400);
