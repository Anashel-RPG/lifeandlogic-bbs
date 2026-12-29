// The one name of Node that the library uses. It is on by itself at the compatibility date of our examples. An older Worker adds the flag « nodejs_als ».
declare module 'node:async_hooks' {
  export class AsyncLocalStorage<T> {
    run<R>(store: T, work: () => R): R;
    getStore(): T | undefined;
  }
}

// For the files of check/ that run on plain Node and that no Worker imports: the few functions they call, because the bench has no other types of Node.
declare module 'node:child_process' {
  export function execFile(file: string, args: readonly string[], options: { cwd?: string; timeout?: number; maxBuffer?: number; env?: Record<string, string | undefined> }, done: (error: Error | null, out: string, err: string) => void): unknown;
  export function spawnSync(file: string, args: readonly string[], options: { encoding: 'utf8' }): { status: number | null; stdout: string; stderr: string };
}
declare module 'node:fs' {
  export function cpSync(from: string, to: string, options?: { recursive?: boolean; dereference?: boolean; filter?: (from: string, to: string) => boolean }): void;
  export function existsSync(path: string): boolean;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
  export function mkdtempSync(start: string): string;
  export function readFileSync(path: string, as: 'utf8'): string;
  export function readFileSync(path: string): Uint8Array;
  export function readdirSync(path: string, options?: { recursive?: boolean }): string[];
  export function realpathSync(path: string): string;
  export function statSync(path: string): { isFile(): boolean };
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
  export function symlinkSync(to: string, path: string, kind?: 'dir' | 'file' | 'junction'): void;
  export function writeFileSync(path: string, text: string): void;
}
declare module 'node:crypto' { interface Hash { update(data: string | Uint8Array): Hash; digest(as: 'hex'): string } export function createHash(kind: 'sha256'): Hash; }
declare module 'node:os' { export function homedir(): string; export function tmpdir(): string; }
declare module 'node:module' { export function createRequire(beside: string): (name: string) => unknown; }
declare module 'node:path' {
  export function basename(path: string): string;
  export function dirname(path: string): string;
  export function join(...parts: string[]): string;
  export function relative(from: string, to: string): string;
  export const posix: { basename(path: string): string; relative(from: string, to: string): string };
  export function resolve(...parts: string[]): string;
}
declare module 'node:process' {
  export const argv: string[];
  export const env: Record<string, string | undefined>;
  export const execPath: string;
  export function cwd(): string;
  export function exit(code: number): never;
}
