// follows: simple, place
// What this tool starts, it stops, also when a test fails or falls. The number of each program is written beside the stores,
// so that a later start ends what a killed test left behind.
import { AsyncLocalStorage } from 'node:async_hooks';
import childProcess, { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { removeCopy } from './build.mjs';

const ROOT = join(realpathSync(tmpdir()), 'bbs-practice'), running = new Map();
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const end = (pid) => { try { process.kill(pid, 'SIGKILL'); } catch { /* it has ended */ } };
/** The name of a program that runs, and when it started. One that started after the list was last written took the number of another: it is left alone. */
function programOf(pid) {
  const said = (command, ...given) => spawnSync(command, given, { encoding: 'utf8', windowsHide: true, env: { ...process.env, LC_ALL: 'C' } }).stdout ?? '';
  const [, at, name = ''] = (process.platform === 'win32'
    ? /^(\S+) (.+)$/m.exec(said('powershell', '-NoProfile', '-NonInteractive', '-Command',
      `Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}' | ForEach-Object { $_.CreationDate.ToString('o') + ' ' + $_.Name }`))
    : /^(\w+ +\w+ +\d+ [\d:]+ \d{4}) +(.+)$/m.exec(said('ps', '-o', 'lstart=', '-o', 'comm=', '-p', String(pid)))) ?? [];
  return { name, started: Date.parse(at) };
}

// A tool that stops leaves an empty list: its numbers belong to nobody any more, and this computer gives them to other programs.
process.on('exit', () => { for (const [folder, pids] of running) { pids.forEach(end); pids.clear(); try { write(folder); } catch { /* the folder has left */ } } });
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(signal, () => process.exit(code));

/** A new empty folder outside the repository. It first ends and removes what a killed test left. */
export function newFolder() {
  mkdirSync(ROOT, { recursive: true });
  for (const name of readdirSync(ROOT)) {
    const at = join(ROOT, name), list = join(at, 'owner.json');
    let left, written;
    try { left = JSON.parse(readFileSync(list, 'utf8')); written = statSync(list).mtimeMs; } catch { continue; } // another start is writing it at this moment
    if (alive(left.owner)) continue;
    for (const pid of left.pids.filter(alive)) { const it = programOf(pid); if (/workerd|chrome/i.test(it.name) && it.started <= written) end(pid); }
    try { emptied(at); } catch { /* a file is still held: the next start tries again */ }
  }
  const folder = mkdtempSync(join(ROOT, 'place-'));
  running.set(folder, new Set());
  write(folder);
  return folder;
}
const write = (folder) => writeFileSync(join(folder, 'owner.json'), JSON.stringify({ owner: process.pid, pids: [...running.get(folder)] }));

const inside = new AsyncLocalStorage(), realSpawn = childProcess.spawn;
childProcess.spawn = (...given) => {
  const child = realSpawn(...given), folder = inside.getStore(), mine = running.get(folder);
  if (mine && child.pid && /workerd|chrome/i.test(String(given[0]))) { mine.add(child.pid); write(folder); child.on('exit', () => { mine.delete(child.pid); }); }
  return child;
};
syncBuiltinESMExports();
/** Runs `start`, and keeps the number of each program that it starts for this folder. */
export const owned = (folder, start) => inside.run(folder, start);
export const programs = (folder) => [...running.get(folder) ?? []].filter(alive);

/** The list goes last: as long as it is there, the next start finds this folder and tries again. */
function emptied(folder) {
  for (const name of readdirSync(folder)) if (name !== 'owner.json') removeCopy(join(folder, name));
  removeCopy(folder);
}
/** Ends every program of this folder, then removes it. */
export async function endFolder(folder) {
  for (const pid of running.get(folder) ?? []) end(pid);
  for (let i = 0; i < 100 && programs(folder).length; i++) await new Promise((go) => setTimeout(go, 50));
  const left = programs(folder);
  running.delete(folder);
  if (left.length) throw new Error(`these programs did not end: ${left.join(', ')}`);
  for (let i = 0; ; i++) try { emptied(folder); return; } catch (e) { if (i === 20) throw e; await new Promise((go) => setTimeout(go, 100)); }
}

export const freePort = () => new Promise((done, no) => {
  const s = createServer();
  s.on('error', no);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); });
});
