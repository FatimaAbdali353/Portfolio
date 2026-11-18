/**
 * Helpers for `pnpm dev:stop`: finding the leftovers of earlier `pnpm dev` runs (website, dashboard and API servers,
 * including ones that were frozen with Ctrl+Z). Pure functions, so they can be tested.
 */

/** The addresses the dev servers use (a new run moves up one number when the old one still holds its port). */
export const DEV_PORTS = [5173, 5174, 5175, 5176, 5177, 5178, 8787, 8788];

/** Reads the output of `ps -Ao pid=,ppid=,stat=,command=`. */
export function parsePs(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    const match = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line);
    if (match)
      rows.push({
        pid: Number(match[1]),
        ppid: Number(match[2]),
        stat: match[3],
        command: match[4],
      });
  }
  return rows;
}

const DEV_PROGRAM = /(^|[\s/])(vite(\.js)?|tsx)(@[\w.-]+)?([\s/]|$)|\/tsx\/|\/vite\/bin/;
const PNPM = /\bpnpm\b/;

/** `pnpm dev:stop` itself, and this script, must never stop themselves. */
const isStopper = (command) => /dev:stop|dev-stop/.test(command);

/**
 * Chooses what to stop: this project's vite and tsx programs, plus the pnpm programs that started them
 * (and anything that is the listener of a dev port and looks like a node dev server).
 * Never includes `protectedPids` (this script and the programs that started it).
 */
export function selectProcesses(rows, { repoRoot, protectedPids, listenerPids = [] }) {
  const protectedSet = new Set(protectedPids);
  const byPid = new Map(rows.map((r) => [r.pid, r]));
  const chosen = new Map();
  for (const row of rows) {
    if (protectedSet.has(row.pid) || isStopper(row.command)) continue;
    // The folder must end at a slash, so a different folder that merely starts with the same name is never matched.
    if (row.command.includes(`${repoRoot}/`) && DEV_PROGRAM.test(row.command))
      chosen.set(row.pid, row);
    if (
      PNPM.test(row.command) &&
      /@portfolio\//.test(row.command) &&
      /--parallel|\sdev(\s|$)/.test(row.command)
    )
      chosen.set(row.pid, row);
  }
  for (const pid of listenerPids) {
    const row = byPid.get(pid);
    if (
      row &&
      !protectedSet.has(pid) &&
      !isStopper(row.command) &&
      /\b(node|vite|tsx)\b/.test(row.command)
    )
      chosen.set(pid, row);
  }
  // The `pnpm dev` that started chosen programs (its command line does not mention the project).
  for (const row of [...chosen.values()]) {
    let parent = byPid.get(row.ppid);
    while (parent && !protectedSet.has(parent.pid) && !isStopper(parent.command)) {
      if (PNPM.test(parent.command) && /\bdev\b|--parallel/.test(parent.command))
        chosen.set(parent.pid, parent);
      parent = byPid.get(parent.ppid);
    }
  }
  return [...chosen.values()].sort((a, b) => a.pid - b.pid);
}

/** The programs that started this one, so they are never stopped by mistake. */
export function ancestorsOf(pid, rows) {
  const byPid = new Map(rows.map((r) => [r.pid, r]));
  const result = [pid];
  for (let row = byPid.get(pid); row && row.ppid > 1; row = byPid.get(row.ppid))
    result.push(row.ppid);
  return result;
}

/** Short, readable description of a program for the summary. */
export function describe(row) {
  const what = /vite/.test(row.command)
    ? row.command.includes('/apps/admin/')
      ? 'dashboard server'
      : row.command.includes('/apps/web/')
        ? 'website server'
        : 'vite server'
    : /tsx/.test(row.command)
      ? 'API server'
      : 'pnpm';
  return `${what} (process ${String(row.pid)}${row.stat.includes('T') ? ', frozen' : ''})`;
}
