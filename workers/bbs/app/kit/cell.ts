// follows: simple
// One value that many windows show, and the words that make a window ask again. Nothing here knows the network or the page.

/** For what lives as long as the page. A window gives its own signal. */
export const ALWAYS = new AbortController().signal;
export interface Cell<T> {
  get(): T;
  set(next: T): void;
  /** Called at each change, until the signal ends. */
  watch(fn: (now: T) => void, signal: AbortSignal): void;
}

/** A fault in one listener goes to the page's fault reporter, and the others still hear. */
function each<T>(all: ReadonlySet<(now: T) => void>, now: T): void {
  for (const fn of [...all]) try { fn(now); } catch (e) { void Promise.reject(e); }
}
function listen<T>(all: Set<(now: T) => void>, fn: (now: T) => void, signal: AbortSignal): void {
  if (signal.aborted) return;
  // A new function each time: the same one given twice is heard twice, and ends with its own signal.
  const mine = (now: T): void => fn(now);
  all.add(mine);
  signal.addEventListener('abort', () => all.delete(mine), { once: true });
}
/** A cell compares values with strict equality, so changing an object in place sends no update. */
export function cell<T>(first: T): Cell<T> {
  const all = new Set<(now: T) => void>();
  let now = first;
  return {
    get: () => now,
    set(next) { if (next === now) return; now = next; each(all, next); },
    watch(fn, signal) { listen(all, fn, signal); },
  };
}

const words = new Set<(word: string) => void>();
/** `mail`, `board`, `conf:<id>`…: every window whose `wants` names it asks again. */
export const tell = (word: string): void => each(words, word);
export const onTold = (fn: (word: string) => void, signal: AbortSignal): void => listen(words, fn, signal);

/** on: the board can be reached. chosen: the person chose « Work Offline ». waiting: the messages that wait to leave. */
export interface Online { readonly on: boolean; readonly chosen: boolean; readonly waiting: number }
export const online = cell<Online>({ on: true, chosen: false, waiting: 0 });
export function setOnline(change: Partial<Online>): void {
  const was = online.get(), next = { ...was, ...change };
  if (was.on === next.on && was.chosen === next.chosen && was.waiting === next.waiting) return;
  online.set(next);
  tell('online');
}
/** Whether a request may leave now. */
export const reachable = (): boolean => { const { on, chosen } = online.get(); return on && !chosen; };
