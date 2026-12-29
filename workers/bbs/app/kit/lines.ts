// follows: edge, quiet, shared
// The lines of the page: mine, the lobby's, and one for each open conference or room. The library keeps each one alive (hub-core/page/live), and this file reads what they say.
import { liveLine, type Held, type Socket } from '#hub-core/page/live';
import type { ConferenceSays, LobbySays, MineSays, RoomSays } from '../../src/shapes/lines';
import { call, heardVersion, release, troubleOf } from './api';
import { ALWAYS, online, reachable, tell } from './cell';
import { say } from './dom';
import { check } from './offline';
import { comeback, spread } from './turns';
import { askDesk, askHello, askTree, hello, me, moveTree, newest, over, quiet, setMailUnread, setNewest, tree } from './store';

/** What a room gives: the number of its last line, and who hears each message. */
export interface Talk { readonly after: () => number; readonly heard: (said: RoomSays) => void }
interface Open {
  readonly path: () => string;
  readonly heard: (said: { say: string }) => void;
  /** Asks for what was missed: between the window's own question and the opening (`first`), then after each cut or sleep. */
  readonly missed: (first: boolean) => Promise<unknown>;
  users: number;
  line: { end(): void } | null;
}
const all = new Map<string, Open>(), talks = new Map<string, Set<Talk>>();
/** A hidden phone keeps its lines two minutes, then closes them. */
const HIDDEN = 120_000;
let asleep = false, sleeping = 0;

// ── After a cut that everybody felt, each line takes its own moment. A person who acts has their lines at once ──
/** About how many lines the board had, at the last word that said it. */
let crowd: number | undefined, acted = 0;
const calm = new Set<() => void>();
const crowds = new Map<string, number | undefined>();
/** About how many lines hear this conference, at its last word. Undefined: fewer than a hundred. */
export const hereAt = (conference: string): number | undefined => crowds.get(conference);
function act(): void { acted = Date.now(); for (const go of calm) go(); calm.clear(); }
const moment = (): Promise<void> => new Promise((go) => { calm.add(go); setTimeout(go, comeback(crowd, Math.random())); });

function socketOf(address: string, heard: Open['heard']): Socket {
  const to = new URL(address, location.href);
  to.protocol = to.protocol.replace(/^http/, 'ws');
  const socket = new WebSocket(to.href);
  // The library reads the sign of life and the closing codes. Our own words are read here.
  socket.addEventListener('message', (e: MessageEvent<unknown>) => {
    if (typeof e.data !== 'string' || !e.data.startsWith('{')) return;
    let said: { say?: unknown };
    try { said = JSON.parse(e.data) as { say?: unknown }; } catch { return; }
    if (typeof said.say === 'string') heard(said as { say: string });
  });
  return socket as unknown as Socket;
}
function openOne(one: Open): void {
  if (one.line || asleep || !reachable()) return;
  let fresh = true, first = true, fell = false, cut = 0;
  one.line = liveLine({
    // While the line is down, and when the board closed it, the usual question says what changed or that the right has ended.
    async ask(): Promise<Held> {
      if (fresh) { fresh = false; return null; }
      if (!reachable()) return 'failed';
      await one.missed(false);
      return null;
    },
    async address(at) {
      const since = cut;
      cut = 0;
      // The first try after the cut only. The next ones are spread by it already.
      if (since > acted) await moment();
      const path = one.path();
      return `${path}${path.includes('?') ? '&' : '?'}at=${at}`;
    },
    mark(mark) {
      if (mark === 'late') { if (!fell && reachable()) void check(); if (!first && !fell) cut = Date.now(); fell = true; }
      if (mark !== 'live' || !(first || fell)) return;
      const { missed } = one, was = first && !fell;
      first = fell = false;
      void missed(was).catch(quiet);
    },
    slow: 30_000,
    open: (address) => socketOf(address, one.heard),
  });
}
const closeOne = (one: Open): void => { one.line?.end(); one.line = null; };
function hold(name: string, made: () => Omit<Open, 'users' | 'line'>): () => void {
  const was = all.get(name), one = was ?? { ...made(), users: 0, line: null };
  if (!was) all.set(name, one);
  one.users++;
  openOne(one);
  return () => { if (--one.users > 0) return; closeOne(one); if (all.get(name) === one) all.delete(name); };
}

// ── What everybody hears at once: each page takes its own moment, and what comes meanwhile makes one question ──
let soon = 0, wanted = 0;
const owed = new Set<'tree' | 'desk' | 'notice'>();
function later(...what: readonly ('tree' | 'desk' | 'notice')[]): void {
  for (const one of what) owed.add(one);
  soon ||= window.setTimeout(() => {
    const now = new Set(owed), desk = now.has('desk') ? askDesk() : null;
    soon = 0; owed.clear();
    if (now.has('tree') || desk) void Promise.all([now.has('tree') ? askTree(wanted) : null, desk]).then(() => tell('board')).catch(quiet);
    if (now.has('notice')) void askHello().then(() => { tell('notice'); say(hello.get()?.board.notice?.text ?? ''); }).catch(quiet);
  }, spread(crowd, Math.random()));
}

function mine(said: MineSays): void {
  switch (said.say) {
    case 'mail': setMailUnread(said.unread); tell('mail'); return;
    // Another browser of this member may have changed the name too, and only `hello` holds it.
    case 'desk': void Promise.all([askDesk(), askHello()]).then(() => tell('desk')).catch(quiet); return;
    case 'rights': void askDesk().catch(quiet); tell(`rights:${said.conference}`); tell('board'); return;
    case 'dates': tell('dates'); return;
    case 'over':
      // This browser signed in again. The library opens the line with the new session, and asks what was missed.
      if (said.why === 'again') return;
      void over(said.why === 'suspended' ? said.suspended : undefined).catch(quiet);
      return;
    default: tell(said.say);
  }
}
function lobby(said: LobbySays): void {
  crowd = said.here ?? crowd;
  if (said.say === 'board') {
    wanted = Math.max(wanted, said.v);
    if (said.moves) moveTree(said.v, said.moves);
    if ((tree.get()?.v ?? -1) < said.v) later('tree');
    if (said.closed) later('desk');
  } else if (said.say === 'notice') later('notice');
  else if (said.release > (Number.parseInt(release(), 10) || 0)) tell('release');
}

/** Opens the line of a conference or of a room while a window wants it. The other words need none: my line and the lobby's bring them. */
export function follow(wants: readonly string[], signal: AbortSignal, talk?: Talk): void {
  if (signal.aborted) return;
  act();
  for (const word of new Set(wants)) {
    const [kind, id = ''] = word.split(/:(.*)/s);
    if (!id || (kind !== 'conf' && kind !== 'room')) continue;
    if (kind === 'room' && talk) {
      const set = talks.get(id) ?? new Set<Talk>();
      talks.set(id, set.add(talk));
      signal.addEventListener('abort', () => { set.delete(talk); if (!set.size) talks.delete(id); }, { once: true });
    }
    const end = hold(word, () => (kind === 'conf' ? {
      path: () => `/api/conferences/${encodeURIComponent(id)}/line`,
      heard: (said) => { const s = said as ConferenceSays; crowds.set(id, s.here);
        if (s.say === 'posts') setNewest(id, s.last); if (s.say === 'posts' || s.say === 'announced') heardVersion(id, s.v);
        // No message moved: the band asks, and the list does not.
        if (s.say === 'announced') { tell(`notices:${id}`); return; } tell(word); if (s.say === 'about') tell(`rights:${id}`); },
      missed: async (first) => {
        const had = newest(id);
        let last = 0;
        // A right that ended, or a conference that is gone: the window asks again, and says it.
        try { ({ last } = await call('GET /api/conferences/:id', { id })); } catch (e) { if (troubleOf(e)?.kind === 'refused') tell(`rights:${id}`); throw e; }
        setNewest(id, last);
        if (!first || last > had) tell(word);
        if (!first) tell(`notices:${id}`);
      },
    } : {
      path: () => `/api/rooms/${encodeURIComponent(id)}/line?after=${Math.max(0, ...[...(talks.get(id) ?? [])].map((t) => t.after()))}`,
      heard: (said) => { for (const t of talks.get(id) ?? []) t.heard(said as RoomSays); },
      // The room sends the missed lines itself, first and once each. The window only looks again at who is there.
      missed: async (first) => { if (!first) tell(word); },
    }));
    signal.addEventListener('abort', end, { once: true });
  }
}

/** What my line would have said while it was cut. */
const MINE = ['mail', 'desk', 'dates', 'invited', 'report'], each = (words: readonly string[]): void => words.forEach(tell);
/** Mine and the lobby's follow who is here. All of them close without a network, and come back with it. */
export function startLines(): void {
  const phone = matchMedia('(pointer: coarse)');
  let who = '', ends: (() => void)[] = [];
  const shut = (): void => all.forEach(closeOne);
  const back = (): void => { void Promise.all([askTree(), askDesk()]).then(() => { each(['board', ...MINE, ...all.keys()]); }).catch(quiet); all.forEach(openOne); };
  const people = (): void => {
    // A person who has no name yet has no line: the board refuses it until they join.
    const m = me(), num = m?.standing === 'member' ? m.id : '';
    if (num === who) return;
    who = num;
    for (const end of ends) end();
    ends = num ? [
      hold('mine', () => ({ path: () => '/api/line', heard: (said) => mine(said as MineSays), missed: async (first) => { if (!first) await askHello(); await askDesk(); if (!first) each(MINE); } })),
      hold('lobby', () => ({ path: () => '/api/lobby', heard: (said) => lobby(said as LobbySays), missed: async () => { later('tree'); } })),
    ] : [];
  };
  let could = reachable();
  online.watch(() => {
    const can = reachable();
    if (can === could) return;
    could = can;
    if (can) back(); else shut();
  }, ALWAYS);
  for (const what of ['pointerdown', 'keydown']) window.addEventListener(what, act, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    // After the library, which opens the lines of a page that is seen again.
    if (document.visibilityState === 'visible') setTimeout(act);
    clearTimeout(sleeping);
    if (document.visibilityState === 'hidden') { if (phone.matches) sleeping = window.setTimeout(() => { asleep = true; shut(); }, HIDDEN); }
    else if (asleep) { asleep = false; back(); }
  });
  hello.watch(people, ALWAYS);
  people();
}
