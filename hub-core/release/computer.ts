// follows: release, vault
// What the gate takes from the computer it runs on: the pinned deploy tool, its sign-in, and the folders that stand outside the project.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Machine } from '#hub-core/release/gate';

/** Installed once for each computer, outside the project. */
const TOOLS = join(homedir(), '.release'), WRANGLER = join(TOOLS, 'node_modules/wrangler'), TOOL = join(WRANGLER, 'bin/wrangler.js');
const NPM = process.platform === 'win32' ? ['cmd', '/c', 'npm'] : ['npm'];
type Settings = ReturnType<Machine['read']['raw']>;
interface DeployTool {
  experimental_readRawConfig(from: { config: string }): { rawConfig: Settings };
  unstable_readConfig(from: { config: string; env?: string }, how: { hideWarnings: true }): Settings;
}
const plain = (x: Settings): Settings => JSON.parse(JSON.stringify(x)) as Settings;

/** The two readers of the deploy tool, for the settings alone. `beside` is a file whose folder, or one above, holds the tool. */
export function readersOf(beside = join(TOOLS, 'package.json')): Machine['read'] {
  const tool = (): DeployTool => createRequire(beside)('wrangler') as DeployTool;
  return { raw: (config) => plain(tool().experimental_readRawConfig({ config }).rawConfig), seen: (config, env) => plain(tool().unstable_readConfig({ config, ...(env ? { env } : {}) }, { hideWarnings: true })) };
}

/** The deploy tool renews its own sign-in, which lives an hour. A drill can last longer, so it is asked again each minute. It stays in memory. */
export function signInOf(tool: readonly string[], now: () => number = Date.now): () => Promise<string> {
  let key = '', until = 0;
  return async () => {
    if (now() < until) return key;
    const { stdout } = spawnSync('node', [...tool, 'auth', 'token', '--json'], { encoding: 'utf8' });
    try { key = (JSON.parse(stdout) as { token?: string }).token ?? ''; } catch { key = ''; }
    if (!key) throw new Error('nobody is signed in to the deploy tool on this computer');
    until = now() + 60_000;
    return key;
  };
}

/** What stops the gate before it starts: a setting that this computer lacks, or another version of the deploy tool than the one the project pins. */
export function computerLacks(pinned: string, needs: Readonly<Record<string, string | undefined>>): string[] {
  const card = join(WRANGLER, 'package.json'), version = existsSync(card) ? (JSON.parse(readFileSync(card, 'utf8')) as { version: string }).version : 'missing';
  return [...Object.entries(needs).flatMap(([name, value]) => (value ? [] : [`${name} is not set`])), ...(version === pinned ? [] : [`the deploy tool is ${version}, and the gate wants ${pinned}`])];
}

/** This computer, as the gate asks for it. `folder` holds the log and the copies, and each computer that ships sees it. */
export function computerOf({ account, folder }: { account: string; folder: string }): Machine {
  return {
    project: process.cwd(), near: [], log: join(folder, 'log'), copies: join(folder, 'copies'), locks: join(TOOLS, 'locks'), account, signIn: signInOf([TOOL]),
    tool: ['node', TOOL], hub: ['node', join(TOOLS, 'hub-core/bin/hub.mjs')],
    install: [...NPM, 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], check: [...NPM, 'run', 'check', '--', '--commit'],
    read: readersOf(), env: { ...process.env, NPM_CONFIG_CACHE: join(TOOLS, 'npm') }, fetch: (url, init) => fetch(url, init), wait: (ms) => new Promise((go) => setTimeout(go, ms)), now: () => Date.now(),
    say: (line) => console.log(line), call: (text) => console.error(`CALL A PERSON · ${text}`),
  };
}
