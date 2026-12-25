// Holds one program, and never lets it outlive the command that asked for it.
//
//   node leash.mjs [--stop <file>]... [--grace <seconds>] [--alone] <seconds> <program> [arguments...]
//
// The parent keeps a pipe open on file descriptor 3. When that pipe closes, for any
// reason (Ctrl-C, a closed terminal, a crash, kill -9), the program and everything it
// started are ended. The same happens when the time is up or the program is finished,
// so a dev server an agent left running goes too. And when one of the stop files appears.
//
//   --grace   how long it gets to tidy up before it is ended the hard way
//   --alone   it can't start anything, so don't spend time looking for what it started
import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { Socket } from 'node:net';

const TIME_IS_UP = 124;
const CALLED_OFF = 130;
const LOOK_EVERY = 2000;
const windows = process.platform === 'win32';
const words = process.argv.slice(2);
const stopFiles = [];
let grace = 1.5;
let alone = windows;
while (/^--/.test(words[0])) {
  const word = words.shift();
  if (word === '--stop') stopFiles.push(words.shift());
  if (word === '--grace') grace = Number(words.shift());
  if (word === '--alone') alone = true;
}
const [seconds, program, ...args] = words;
const mark = `LOOP_FACTORY_LEASH=${randomUUID()}`;

const agent = spawn(program, args, {
  stdio: ['inherit', 'inherit', 'inherit'],
  detached: !windows, // its own process group, so most of the family can be ended at once
  env: { ...process.env, LOOP_FACTORY_LEASH: mark.split('=')[1] },
  windowsHide: true,
  windowsVerbatimArguments: process.env.LOOP_FACTORY_VERBATIM === '1'
});

// ---- who belongs to it -----------------------------------------------------------------
//
// An agent gives each shell command a process group of its own, so ending the agent's group
// is not enough. Every two seconds this notes who descends from it. A process is known by its
// number and the moment it started, because numbers are used again.

const PS = ['-Ao', 'pid=,ppid=,pgid=,lstart='];
const plain = { env: { PATH: process.env.PATH, LC_ALL: 'C' }, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] };
let family = new Map(); // number: when it started
let groups = new Set();

function note(listing) {
  const all = listing.split('\n').flatMap((row) => {
    const [, pid, parent, group, born] = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(row) || [];
    return pid && Number(pid) > 1 && Number(pid) !== process.pid ? [{ pid: Number(pid), parent: Number(parent), group: Number(group), born }] : [];
  });
  const mine = all.filter(({ pid, born }) => pid === agent.pid || family.get(pid) === born);
  const pids = new Set(mine.map(({ pid }) => pid));
  const seen = new Set([...groups, agent.pid, ...mine.map(({ group }) => group)]); // a group outlives the shell that began it
  for (let more = true; more;) {
    more = false;
    for (const one of all) {
      if (pids.has(one.pid) || !(pids.has(one.parent) || seen.has(one.group))) continue;
      pids.add(one.pid);
      seen.add(one.group);
      more = true;
    }
  }
  const members = all.filter(({ pid }) => pids.has(pid));
  family = new Map(members.map(({ pid, born }) => [pid, born]));
  groups = new Set(members.map(({ group }) => group));
}

if (!alone) {
  setInterval(() => {
    if (ending === null) execFile('ps', PS, plain, (error, listing) => { if (!error && ending === null) note(listing); });
  }, LOOK_EVERY);
}

/** Those that started and lost their parent between two looks still carry the mark in their environment. */
function marked() {
  if (process.platform === 'linux') {
    return readdirSync('/proc').filter((name) => /^\d+$/.test(name)).filter((name) => {
      try { return readFileSync(`/proc/${name}/environ`, 'utf8').includes(mark); } catch { return false; }
    }).map(Number);
  }
  return execFileSync('ps', ['-Eww', '-Ao', 'pid=,command='], plain).split('\n').filter((row) => row.includes(mark)).map((row) => parseInt(row, 10));
}

// ---- the end ---------------------------------------------------------------------------

let ending = null;

function end(code) {
  if (ending !== null) return;
  ending = code;
  signalFamily('SIGTERM');
  setTimeout(() => leave(code), grace * 1000);
}

function leave(code) {
  signalFamily('SIGKILL');
  process.exit(code);
}

function signalFamily(signal) {
  if (!agent.pid) return;
  if (windows) {
    spawnSync('taskkill', ['/pid', String(agent.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
    return;
  }
  const others = new Set();
  if (!alone) {
    try { note(execFileSync('ps', PS, plain)); } catch { /* no ps here: the group is all there is */ }
    for (const pid of family.keys()) others.add(pid);
    if (signal === 'SIGKILL') try { for (const pid of marked()) others.add(pid); } catch { /* the same */ }
  }
  const send = (pid) => { try { process.kill(pid, signal); } catch { /* already gone */ } };
  send(-agent.pid);
  for (const pid of others) if (pid > 1 && pid !== process.pid) send(pid);
}

agent.on('error', (error) => { process.stderr.write(`could not start ${program}: ${error.message}\n`); process.exit(127); });
agent.on('exit', (code) => leave(ending ?? code ?? 1));

const parent = new Socket({ fd: 3, readable: true, writable: false });
parent.on('close', () => end(CALLED_OFF));
parent.on('error', () => end(CALLED_OFF));
parent.resume();
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => end(CALLED_OFF));
setTimeout(() => end(TIME_IS_UP), Number(seconds) * 1000);
if (stopFiles.length) setInterval(() => { if (stopFiles.some((file) => existsSync(file))) end(CALLED_OFF); }, 400);
