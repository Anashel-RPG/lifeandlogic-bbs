// follows: simple, edge, quiet
// The rooms that this person may open, and the invitations that wait for them.
import type { Invitation, RoomView } from '../../src/shapes/chat';
import type { RoomRow } from '../../src/shapes/conf';
import { call } from '../kit/api';
import { say } from '../kit/dom';
import { open, windows } from '../kit/port';
import { cell, hello, me, onTold, quiet, tell, tree } from '../kit/store';
import type { Given } from '../kit/types';
import { INVITED } from './words';

/** The board makes this one, and it is the window « Public Chat ». */
const MAIN = 'r-main';
export const mainRoom = (): RoomRow | undefined => { const rooms = tree.get()?.rooms ?? []; return rooms.find((r) => r.id === MAIN) ?? rooms[0]; };
export const mainId = (): string => mainRoom()?.id ?? MAIN;
export const isMain = (id: string): boolean => id === mainId();
/** « Public Chat » has one window, whatever way leads there. */
export const openRoom = (id: string, from: Element | null = null): void => { if (isMain(id)) void open('chat', {}, { from }); else void open('room', { id }, { from }); };

/** The word that this area tells its own windows. A word of the kind « room:<id> » opens a line, so this one stays far from it. */
export const MY_ROOMS = 'my-rooms';
const own = cell<readonly RoomRow[]>([]);
/** The public rooms of the tree, then the private ones where I have a place. */
export function otherRooms(): readonly { readonly room: RoomRow; readonly hidden: boolean }[] {
  const all = tree.get()?.rooms ?? [];
  return [...all.filter((r) => !isMain(r.id)).map((room) => ({ room, hidden: false })),
    ...own.get().filter((r) => !isMain(r.id) && !all.some((a) => a.id === r.id)).map((room) => ({ room, hidden: true }))];
}
export async function askRooms(): Promise<void> { if (!me()) return; own.set((await call('GET /api/rooms', {})).rows); tell(MY_ROOMS); }

/** What the open windows know of their rooms: the commands ask here. */
const known = new Map<string, RoomView>();
export const knows = (room: RoomView): void => { known.set(room.id, room); };
/** The person left it, or removed it. */
export const forgetRoom = (id: string): void => { known.delete(id); };
export const knownRoom = (id: string | undefined): RoomView | undefined => (id ? known.get(id) : undefined);
/** The room of a window: `chat` is the main one, and `room` says its own. */
export const roomOf = (kind: string, given: Given): string | undefined => (kind === 'chat' ? mainId() : kind === 'room' ? given['id'] : undefined);
export const openRooms = (): readonly string[] => windows().map((w) => roomOf(w.kind, w.given)).filter((id) => id !== undefined);

// ── The invitations ──
export const invitations = cell<readonly Invitation[]>([]);
/** Those that this page has shown. « Later » leaves them in the list, and the window does not open again by itself for them. */
const shown = new Set<string>();
export const forgetShown = (id: string): void => { shown.delete(id); };

const settled = (): boolean => document.querySelector('#stage[data-ready]') !== null;
/** The windows of the last visit come back first. */
const ready = async (): Promise<void> => { while (!settled()) await new Promise((ok) => setTimeout(ok, 100)); };

/** Whoever is writing goes on writing: the window comes to the front, and the focus stays where it was. The shell raises the window that takes the focus, so the
 *  focus must never leave: `quiet` opens the window without it. Behind a question the window waits, and on a phone the window behind cannot keep the focus. */
function show(): void {
  const had = document.activeElement, stays = had instanceof HTMLElement && had !== document.body && !document.querySelector('.veil');
  const how = { from: had, quiet: stays };
  void open('invited', {}, how);
  if (stays && had.closest('[inert]')) windows().find((w) => w.kind === 'invited')?.front();
}

export async function askInvitations(): Promise<void> {
  const num = me()?.id;
  if (!num) return;
  const { rows } = await call('GET /api/invitations', {});
  if (me()?.id !== num) return;
  invitations.set(rows);
  tell(MY_ROOMS);
  const fresh = rows.filter((i) => !shown.has(i.id)), [first] = fresh;
  if (!first) return;
  await ready();
  if (me()?.id !== num) return;
  for (const i of fresh) shown.add(i.id);
  if (!windows().some((w) => w.kind === 'invited')) show();
  say(INVITED.says(first.from.name, first.name));
}

/** Once, when the page starts. */
export function startRooms(): void {
  const always = new AbortController().signal;
  let who = '';
  const ask = (): void => { void askInvitations().catch(quiet); };
  onTold((word) => { if (word === 'invited') ask(); }, always);
  hello.watch(() => {
    const m = me(), num = m?.standing === 'member' ? m.id : '';
    if (num === who) return;
    who = num;
    own.set([]); invitations.set([]); shown.clear(); known.clear();
    if (num) ask();
  }, always);
}
