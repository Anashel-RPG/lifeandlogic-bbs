// follows: edge, quiet, shared
// The page's end of a line. The object says « ask 42 », and the page asks its usual question. No framework and no Cloudflare type.
import { askOf, closingOf, HERE, type Closing } from '#hub-core/page/closing';
import { Trouble } from '#hub-core/page/request';
import type { Shown, View } from '#hub-core/page/screen';

/** « live »: a change shows within seconds. « late »: the line is down and the page asks slowly, so show the age of the figures. « ended »: nothing comes any more. */
export type Mark = 'live' | 'late' | 'ended';
/** What a question brought: the number of the last change that the answer holds, or null when the service gives none. « refused » ends everything. */
export type Held = number | null | 'refused' | 'failed';
export interface Numbered extends View { number?: number }

const heldIn = (why: Trouble): Held => (why.kind === 'refused' && why.status !== 429 ? 'refused' : 'failed');
/** The same, read in what a screen of page/screen has just drawn. */
export const heldBy = ({ why, data }: Shown<Numbered>): Held => (why ? heldIn(why) : data?.number ?? null);

/** The few parts of a WebSocket that are used here. */
export interface Socket {
  send(text: string): void;
  close(): void;
  addEventListener(event: 'open' | 'message' | 'close', heard: (e: { data?: unknown; code?: number }) => void): void;
}
interface Seen { readonly visibilityState: string; addEventListener(event: 'visibilitychange', heard: () => void): void; removeEventListener(event: 'visibilitychange', heard: () => void): void }

const BEAT = 10_000, WAITS = [1_000, 2_000, 4_000, 8_000, 15_000], BEHIND = [2_000, 4_000, 8_000, 15_000], NEVER = Infinity;
const nth = (list: readonly number[], n: number): number => list[Math.min(n, list.length - 1)]!;
/** Up to three seconds of chance: a release that cuts every line does not bring everybody back at once. */
const about = (ms: number): number => ms + Math.random() * 3_000;
/** Starts a clock, and gives back what stops it. */
const later = (ms: number, fn: () => void): (() => void) => { const timer = setTimeout(fn, ms); return () => clearTimeout(timer); };
/** A browser opens a line at « wss », whatever the page writes. */
function browserSocket(address: string): Socket {
  const to = new URL(address, (globalThis as { location?: { href: string } }).location?.href);
  to.protocol = to.protocol.replace(/^http/, 'ws');
  return new WebSocket(to.href) as unknown as Socket;
}

export function liveLine(p: {
  /** The page's usual question. It draws the answer, and says which change the answer holds. */
  ask: () => Promise<Held>;
  /** Where the line opens, with the number that the page holds. A promise when a pass must be asked first. Null: the line is turned off, and the page asks slowly. */
  address: (at: number) => string | null | Promise<string | null>;
  /** The small mark on the screen. `why` is for the code of the page, and is never a sentence told to the person. */
  mark: (mark: Mark, why?: Closing) => void;
  /** Between two questions while the line is down, in milliseconds. */
  slow?: number;
  /** The least time between two questions while changes pour in. */
  gap?: number;
  open?: (address: string) => Socket;
}): { end(): void } {
  const { slow = 15_000, gap = 1_000, open: make = browserSocket } = p, page = (globalThis as { document?: Seen }).document;
  const hidden = (): boolean => page?.visibilityState === 'hidden';
  let left = false, over = false, shown: Mark | null = null;
  const say = (mark: Mark, why?: Closing): void => {
    if (mark === shown || left) return;
    shown = mark;
    // A fault in the project's drawing goes to its fault reporter, and the line goes on.
    try { p.mark(mark, why); } catch (e) { void Promise.reject(e); }
  };

  // ── The question. One is open at a time, and nothing cancels it. ──
  let held = -1, wanted = -1, bare = false, owed = true, fresh = false, asking = false, askedAt = 0, behind = 0, due = NEVER;
  let calm = (): void => {};
  /** The first line waits for the first good answer. */
  let gate = true;
  /** No wait is longer than this, even when somebody sets the clock of the computer back. */
  const longest = Math.max(slow, gap, 15_000) + 3_000;

  /** A hidden page keeps what is due and asks at its return. */
  function arm(): void {
    calm();
    if (!left && !asking && due !== NEVER && !hidden()) calm = later(Math.min(Math.max(0, due - Date.now()), longest), () => void question());
  }
  function plan(at: number): void { due = Math.min(due, at); arm(); }
  async function question(): Promise<void> {
    due = NEVER; bare = fresh = false; asking = true; askedAt = Date.now();
    const told = wanted;
    let got: Held = 'failed', bug: { e: unknown } | null = null;
    try { got = await p.ask(); } catch (e) { if (e instanceof Trouble) got = heldIn(e); else bug = { e }; }
    asking = false;
    if (!left) answered(got, told);
    if (bug) throw bug.e;
  }
  /** `told`: the last change announced before the question left. An answer without a number is worth that one, and no later one. */
  function answered(got: Held, told: number): void {
    const now = Date.now();
    if (got === 'refused') { due = NEVER; calm(); return stop('notAllowed'); }
    if (got !== 'failed') held = got ?? told;
    owed = got === 'failed' || bare || wanted > held;
    if (got === 'failed') due = now + about(slow);
    else if (!owed) { behind = 0; due = up || over ? NEVER : now + about(slow); }
    // A change came during the question, or the view does not hold yet the change that was announced.
    else due = fresh ? Math.max(now, askedAt + gap) : now + nth(BEHIND, behind++);
    if (gate && got === 'failed') say('late');
    if (gate && got !== 'failed') { gate = false; void open(); }
    arm();
  }
  function heard(data: unknown): void {
    waiting = false;
    const said = askOf(data);
    if (!said) return;
    // The bare word also comes after a record was restored: the number announced before it means nothing now.
    bare ||= said.number === null;
    wanted = said.number ?? -1;
    if (!bare && wanted <= held) return;
    owed = fresh = true;
    plan(Math.max(Date.now(), askedAt + gap));
  }

  // ── The line. ──
  let line: Socket | null = null, turn = 0, up = false, waiting = false, openedAt = 0, beatAt = 0, tries = 0;
  let still = (): void => {};

  function drop(): void {
    const was = line;
    line = null; turn++; up = waiting = false;
    still();
    try { was?.close(); } catch { /* it was not open yet */ }
  }
  /** Every try goes through here, so a line that opens and falls at once waits longer each time. */
  function lost(): void {
    drop();
    if (left || over) return;
    say('late');
    still = later(about(nth(WAITS, tries++)), () => void open());
    plan(Date.now() + about(slow));
  }
  function stop(why: Closing): void { over = true; drop(); say('ended', why); }
  /** The page is seen again, or the computer woke. The old line cannot be trusted, so another opens now and the page asks once. */
  function back(): void {
    drop();
    say('late');
    tries = 0; owed = true;
    if (!gate) void open();
    plan(Math.max(Date.now(), askedAt + gap));
  }
  async function open(): Promise<void> {
    if (left || over || hidden()) return;
    const mine = ++turn;
    let to: string | null = null, bug: { e: unknown } | null = null;
    beatAt = Date.now();
    try { to = await p.address(Math.max(held, 0)); } catch (e) {
      if (!(e instanceof Trouble)) bug = { e };
      else if (heldIn(e) === 'refused' && mine === turn) return stop('notAllowed');
    }
    if (mine !== turn) return;
    let it: Socket | null = null;
    try { it = to === null ? null : make(to); } catch { /* the address is not one: the page still asks slowly */ }
    if (!it) lost(); else follow(it);
    if (bug) throw bug.e;
  }
  function follow(it: Socket): void {
    line = it;
    // An opening that never ends is a fallen line.
    still = later(BEAT, lost);
    it.addEventListener('open', () => {
      if (line !== it) return;
      up = true;
      openedAt = beatAt = Date.now();
      // The object has our number and says « ask » when we are behind. The slow question is no longer needed.
      if (!owed) { due = NEVER; arm(); }
      say('live');
      beat();
    });
    it.addEventListener('message', (e) => { if (line === it) heard(e.data); });
    it.addEventListener('close', (e) => { if (line === it) closed(closingOf(e.code)); });
  }
  function beat(): void {
    still();
    const now = Date.now();
    if (now - beatAt > 2 * BEAT && !hidden()) return back();
    if (waiting) return lost();
    if (now - openedAt >= BEAT) tries = 0;
    waiting = true; beatAt = now;
    still = later(BEAT, beat);
    try { line?.send(HERE); } catch { /* the close that follows opens another */ }
  }
  function closed(why: Closing | null): void {
    if (why && why !== 'notAllowed') return stop(why);
    lost();
    if (!why) return;
    // The session may have been renewed since the line opened, or the rights changed. The usual question, asked after this moment, decides: refused, it stops everything.
    owed = bare = fresh = true;
    plan(Date.now());
  }

  const seen = (): void => {
    if (left || hidden()) return;
    if (!over && (!line || Date.now() - beatAt > 2 * BEAT)) back(); else arm();
  };
  page?.addEventListener('visibilitychange', seen);
  void question();
  return {
    end() {
      left = true;
      drop();
      calm();
      page?.removeEventListener('visibilitychange', seen);
    },
  };
}
