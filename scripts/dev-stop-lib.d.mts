export interface ProcessRow {
  pid: number;
  ppid: number;
  stat: string;
  command: string;
}
export const DEV_PORTS: number[];
export function parsePs(text: string): ProcessRow[];
export function selectProcesses(
  rows: ProcessRow[],
  options: { repoRoot: string; protectedPids: number[]; listenerPids?: number[] },
): ProcessRow[];
export function ancestorsOf(pid: number, rows: ProcessRow[]): number[];
export function describe(row: ProcessRow): string;
