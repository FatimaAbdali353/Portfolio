import { describe, expect, it } from 'vitest';
import {
  ancestorsOf,
  describe as describeRow,
  parsePs,
  selectProcesses,
} from '../scripts/dev-stop-lib.mjs';

const REPO = '/Users/me/Portfolio';
const ps = `
  100     1 Ss   /sbin/launchd
  200   100 S    /Applications/Visual Studio Code.app/Contents/MacOS/Code Helper
  300   200 S    node /opt/homebrew/bin/pnpm dev
  301   300 S    node /opt/homebrew/bin/pnpm --parallel --filter @portfolio/web --filter @portfolio/admin --filter @portfolio/api dev
  302   301 T    node ${REPO}/apps/admin/node_modules/.bin/../vite/bin/vite.js --port 5174
  303   301 T    node ${REPO}/apps/web/node_modules/.bin/../vite/bin/vite.js --port 5173
  304   301 SN   node ${REPO}/apps/api/node_modules/.bin/../tsx/dist/cli.mjs watch src/server.ts
  305   304 SN   /opt/homebrew/Cellar/node/26.5.0/bin/node --require ${REPO}/node_modules/.pnpm/tsx@4/x.cjs src/server.ts
  400   200 S    node /Users/me/OtherProject/node_modules/.bin/vite --port 3000
  500   200 S    node /opt/homebrew/bin/pnpm dev:stop
  501   500 S    node ${REPO}/scripts/dev-stop.mjs
  600   200 S    node /Users/me/Portfolio-copy/node_modules/.bin/vite
`;
const rows = parsePs(ps);
const pids = (list: { pid: number }[]) => list.map((r) => r.pid);

describe('dev:stop', () => {
  it('reads the process list', () => {
    expect(rows).toHaveLength(12);
    expect(rows.find((r) => r.pid === 302)).toMatchObject({ ppid: 301, stat: 'T' });
  });

  it("chooses this project's servers and the pnpm programs that started them, frozen or not", () => {
    const chosen = selectProcesses(rows, { repoRoot: REPO, protectedPids: ancestorsOf(501, rows) });
    expect(pids(chosen)).toEqual([300, 301, 302, 303, 304, 305]);
  });

  it('never chooses other projects, other folders that merely start with the same name, or itself', () => {
    const chosen = pids(
      selectProcesses(rows, { repoRoot: REPO, protectedPids: ancestorsOf(501, rows) }),
    );
    for (const pid of [400, 600, 500, 501, 200]) expect(chosen).not.toContain(pid);
  });

  it('also takes the program that holds a dev port, but only when it looks like a node dev server', () => {
    const extra = parsePs(
      `${ps}\n  700 200 S    node /somewhere/else/server.js\n  701 200 S    /Applications/Spotify.app/Contents/MacOS/Spotify\n`,
    );
    const chosen = pids(
      selectProcesses(extra, {
        repoRoot: REPO,
        protectedPids: [501, 500],
        listenerPids: [700, 701],
      }),
    );
    expect(chosen).toContain(700);
    expect(chosen).not.toContain(701);
  });

  it('knows which programs started it, so they are never stopped', () => {
    expect(ancestorsOf(501, rows)).toEqual([501, 500, 200, 100]);
  });

  it('describes programs plainly and says when one is frozen', () => {
    const find = (pid: number) => {
      const row = rows.find((r) => r.pid === pid);
      if (!row) throw new Error(`no process ${String(pid)}`);
      return row;
    };
    expect(describeRow(find(302))).toBe('dashboard server (process 302, frozen)');
    expect(describeRow(find(303))).toBe('website server (process 303, frozen)');
    expect(describeRow(find(304))).toBe('API server (process 304)');
    expect(describeRow(find(300))).toBe('pnpm (process 300)');
  });

  it('finds nothing to stop on a clean computer', () => {
    const clean = parsePs('  100 1 Ss /sbin/launchd\n  200 100 S /usr/bin/zsh\n');
    expect(selectProcesses(clean, { repoRoot: REPO, protectedPids: [200] })).toEqual([]);
  });
});
