#!/usr/bin/env node
/**
 * pnpm dev:stop      stops every leftover dev server of this project (website, dashboard, API), even frozen ones
 * pnpm dev:stop --list   only shows what it would stop
 *
 * Why: pressing Ctrl+Z (instead of Ctrl+C) freezes `pnpm dev`, which keeps holding its ports but answers nothing. A frozen program
 * ignores the normal stop signal until it is woken up, so this script wakes each one first (SIGCONT) and then stops it.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEV_PORTS, ancestorsOf, describe, parsePs, selectProcesses } from './dev-stop-lib.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const listOnly = process.argv.includes('--list');
const run = (command, args) => {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (error) {
    return typeof error?.stdout === 'string' ? error.stdout : '';
  }
};
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const send = (pid, signal) => {
  try {
    process.kill(pid, signal);
  } catch {
    // already gone
  }
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const rows = parsePs(run('ps', ['-Ao', 'pid=,ppid=,stat=,command=']));
const listenerPids = run('lsof', ['-nP', `-iTCP:${DEV_PORTS.join(',')}`, '-sTCP:LISTEN', '-t'])
  .split('\n')
  .filter(Boolean)
  .map(Number);
const targets = selectProcesses(rows, {
  repoRoot,
  protectedPids: ancestorsOf(process.pid, rows),
  listenerPids,
});

if (targets.length === 0) {
  console.log('Nothing to stop: no leftover dev servers were found. You can run: pnpm dev');
  process.exit(0);
}
console.log(`${listOnly ? 'Would stop' : 'Stopping'} ${String(targets.length)} program(s):`);
for (const row of targets) console.log(`  - ${describe(row)}`);
if (listOnly) process.exit(0);

for (const row of targets) send(row.pid, 'SIGCONT'); // wake frozen ones so they can hear the next signal
for (const row of targets) send(row.pid, 'SIGTERM');
await sleep(1500);
const stubborn = targets.filter((row) => alive(row.pid));
for (const row of stubborn) send(row.pid, 'SIGKILL');
await sleep(300);

const stillListening = run('lsof', ['-nP', `-iTCP:${DEV_PORTS.join(',')}`, '-sTCP:LISTEN'])
  .split('\n')
  .slice(1)
  .filter(Boolean);
if (stillListening.length === 0) {
  console.log('Done. All dev ports are free. Start again with: pnpm dev');
} else {
  console.log('Stopped, but something else still listens on a dev port:');
  for (const line of stillListening) console.log(`  ${line.replace(/\s+/g, ' ').slice(0, 100)}`);
  console.log("It is not part of this project's dev servers; close that program yourself.");
}
