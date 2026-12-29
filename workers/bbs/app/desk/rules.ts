// follows: rule, simple
// What the Desktop decides, with no page, no network and no clock: the objects of the home screen, the shortcuts, the choice of a drawing, what Save sends, the words of a connection.
import { ROLES, type Role } from '../../art/roles';
import type { Branch, RoomRow } from '../../src/shapes/conf';
import type { Settings, Shortcut } from '../../src/shapes/desk';
import { OWN } from '../../src/words/links';
import { THING_NAMES } from './words';

// ── The objects of the board ──
export interface Thing { readonly key: string; readonly label: string; readonly icon: string; /** A visitor is asked to sign in. */ readonly member?: boolean }
/** In the order of the home screen. Settings and New Message are tools of this window and lines of the menus. */
export const THINGS: readonly Thing[] = [
  { key: 'mail', label: THING_NAMES.mail, icon: 'mail', member: true }, { key: 'board', label: THING_NAMES.board, icon: 'board' },
  { key: 'community', label: THING_NAMES.community, icon: 'network', member: true }, { key: 'news', label: THING_NAMES.news, icon: 'news' },
  { key: 'directory', label: THING_NAMES.directory, icon: 'address', member: true }, { key: 'files', label: THING_NAMES.files, icon: 'files', member: true },
  { key: 'chat', label: THING_NAMES.chat, icon: 'chat', member: true },
  { key: 'calendar', label: THING_NAMES.calendar, icon: 'calendar', member: true }, { key: 'search', label: THING_NAMES.search, icon: 'search' },
  { key: 'session', label: THING_NAMES.session, icon: 'time', member: true },
  { key: 'support', label: THING_NAMES.support, icon: 'telephone' }, { key: 'help', label: THING_NAMES.help, icon: 'help' },
];
/** The icon of the board on the background. It opens the home screen, and the name of the board is the name of both. */
export const BOARD: Thing = { key: 'desktop', label: THING_NAMES.desktop, icon: 'desktop' };
/** The icon of the home screen that makes the BBS of a member. Its key is the name of the command. */
/** Under an icon, the name of the board keeps one line: « Life and Logic BBS » is « Life & Logic ». */
export const shortName = (name: string): string => name.replace(/ BBS$/, '').replace(/ and /g, ' & ');
export const MINE: Thing = { key: 'make-home', label: THING_NAMES['make-home'], icon: 'home', member: true };

/** What every member finds down the left side of the background, from the first day. */
export const LEFT: readonly string[] = ['mail', 'board', 'community'];
/** The same side for somebody who reads as a guest: they have no mail. */
export const GUEST_LEFT: readonly string[] = ['board', 'community'];

// ── The drawing of each object ──
/** What the home screen shows first: its objects, its tools, its title, the envelope of News and the mark of what is unread. They are asked while the board still answers. */
export const AHEAD: readonly string[] = [...THINGS.map((t) => t.icon), MINE.icon, 'flag', 'message', 'reply', 'next', 'address-tool', 'chat-tool', 'profile', 'settings', 'desktop'];
const KNOWN = new Set(ROLES.map((r) => r.key));
export const roleOf = (key: string): Role => ROLES.find((r) => r.key === key) ?? ROLES[0]!;
/** `key`: the name of one of the objects, or `shortcut:<id>`. A drawing that left the list gives the first one back. */
export function drawingOf(key: string, first: string, chosen: Settings['deskIcons']): string {
  const own = Object.hasOwn(chosen, key) ? chosen[key]! : first;
  return KNOWN.has(own) ? own : KNOWN.has(first) ? first : 'document';
}
/** The whole list goes to the account. An object that has its first drawing is not in it. */
export function withDrawing(chosen: Settings['deskIcons'], key: string, first: string, drawing: string): Settings['deskIcons'] {
  const { [key]: _was, ...others } = chosen;
  return drawing === first || !KNOWN.has(drawing) ? others : { ...others, [key]: drawing };
}
export const PAGE = 15;
const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export function found(word: string): readonly Role[] {
  const looked = plain(word);
  return looked ? ROLES.filter((r) => plain(`${r.label} ${r.key} ${r.group}`).includes(looked)) : ROLES;
}
export interface Sheet { readonly rows: readonly Role[]; readonly count: number; readonly page: number; readonly last: number }
/** `page` begins at 0. One that is out of the list becomes the nearest one. */
export function sheetOf(word: string, page: number): Sheet {
  const all = found(word), last = Math.max(0, Math.ceil(all.length / PAGE) - 1), at = Math.max(0, Math.min(page, last));
  return { rows: all.slice(at * PAGE, (at + 1) * PAGE), count: all.length, page: at, last };
}
export const pageOf = (key: string): number => Math.max(0, Math.floor(ROLES.findIndex((r) => r.key === key) / PAGE));

// ── The tree ──
export interface Leaf extends Pick<Branch, 'id' | 'name' | 'parent' | 'icon' | 'kind' | 'order'> { readonly closed: boolean }
const RANK = { talk: 0, home: 1, news: 2, library: 3 } as const;
const inOrder = (a: Leaf, b: Leaf): number => RANK[a.kind] - RANK[b.kind] || a.order - b.order || a.name.localeCompare(b.name);
/** Those with nothing above them that this person can see. A closed conference shows even when its parent is hidden from them. */
export function topOf(all: readonly Leaf[]): readonly Leaf[] {
  const names = new Set(all.map((l) => l.id));
  return all.filter((l) => l.parent === null || !names.has(l.parent)).sort(inOrder);
}
export type Entry = { readonly room: RoomRow } | { readonly leaf: Leaf };
/** Help opens this board too, by « Support ». */
export const SYSOP = 'c-frontdesk';
/** The home screen has their icons, and Community has the BBSes. All the other boards keep the order chosen by the operator. */
const ELSEWHERE = new Set<string>([...Object.values(OWN), 'c-library', SYSOP]);
export function shelfOf(all: readonly Leaf[], rooms: readonly RoomRow[]): readonly Entry[] {
  const top = topOf(all).filter((l) => !ELSEWHERE.has(l.id)), talk = top.filter((l) => l.kind === 'talk'), others = top.filter((l) => l.kind === 'news' || l.kind === 'library');
  return [...talk.map((leaf) => ({ leaf })), ...rooms.filter((room) => room.id !== 'r-main').map((room) => ({ room })), ...others.map((leaf) => ({ leaf }))];
}
/** A conference and all that is inside it: its icon has the mark of what is unread in any of them. */
export function insideOf(all: readonly Leaf[], id: string): readonly string[] {
  const found = new Set([id]);
  for (let before = 0; before !== found.size;) { before = found.size; for (const l of all) if (l.parent !== null && found.has(l.parent)) found.add(l.id); }
  return [...found];
}

// ── Shortcuts ──
export type Target = Pick<Shortcut, 'kind' | 'target'>;
const KINDS: ReadonlyMap<string, Shortcut['kind']> = new Map([['conf', 'conference'], ['home', 'conference'], ['room', 'room'], ['person', 'person'], ['folder', 'folder'], ['desk', 'thing']]);
const WINDOWS: Readonly<Record<Exclude<Shortcut['kind'], 'thing'>, string>> = { conference: 'conf', room: 'room', person: 'person', folder: 'folder' };
/** What `data-item="conf:c-1"` can become. Null for a letter, a post or a file. */
export function targetOf(item: string | undefined): Target | null {
  const at = item?.indexOf(':') ?? -1, kind = at > 0 ? KINDS.get(item!.slice(0, at)) : undefined, target = item?.slice(at + 1) ?? '';
  return !kind || !target || (kind === 'thing' && !THINGS.some((t) => t.key === target)) ? null : { kind, target };
}
/** The chosen rows, or the window itself when nothing in it is chosen. */
export function targetsAt(chosen: readonly string[], kind: string, id: string | undefined): readonly Target[] {
  if (chosen.length) { const all = chosen.map(targetOf); return all.every((t) => t !== null) ? all : []; }
  const own = id ? targetOf(`${kind}:${id}`) : null;
  return own ? [own] : [];
}
export const has = (all: readonly Shortcut[], { kind, target }: Target): Shortcut | null => all.find((s) => s.kind === kind && s.target === target) ?? null;
export const windowOf = ({ kind, target }: Target): { readonly kind: string; readonly given: { readonly id: string } } => ({ kind: kind === 'thing' ? target : WINDOWS[kind], given: { id: kind === 'thing' ? '' : target } });
/** A window does not open itself: the thing that it shows is on the screen already. */
export function isItself(to: Target, at: { readonly kind: string; readonly given: Readonly<Record<string, string>> }): boolean {
  const { kind, given } = windowOf(to);
  return (at.kind === kind || (kind === 'conf' && at.kind === 'home' && !at.given['folder'])) && at.given['id'] === given.id;
}
export const shortcutId = (item: string | undefined): string | null => (item?.startsWith('shortcut:') ? item.slice(9) : null);
/** Whether the chosen things are all shortcuts: « Remove » must never touch anything else. */
export const onlyShortcuts = (chosen: readonly string[]): readonly string[] => { const ids = chosen.map(shortcutId); return ids.length && ids.every((id) => id !== null) ? ids : []; };

// ── Settings ──
export const TEXT_SIZES = [90, 100, 115, 130, 150, 175, 200] as const;
type Filled = Readonly<Record<string, string | boolean>>;
const CHECKS = ['remember', 'single', 'autoplay', 'ownLook', 'sound', 'listed', 'online', 'chat'] as const, WORDS = ['look', 'icons', 'lang', 'zone'] as const;
/** Only what differs from the account now, so that a change made on another computer stays. */
export function changeOf(now: Settings, filled: Filled): Partial<Settings> {
  const out: Record<string, unknown> = {};
  for (const name of CHECKS) if (typeof filled[name] === 'boolean' && filled[name] !== now[name]) out[name] = filled[name];
  for (const name of WORDS) if (typeof filled[name] === 'string' && filled[name] !== now[name]) out[name] = filled[name];
  const size = Number(filled['textSize']);
  if (filled['textSize'] !== undefined && size !== now.textSize && (TEXT_SIZES as readonly number[]).includes(size)) out['textSize'] = size;
  // Nobody can be invited to a chat while they do not show that they are here.
  if ((out['online'] ?? now.online) === false && (out['chat'] ?? now.chat) === true) out['chat'] = false;
  if (out['chat'] === now.chat) delete out['chat'];
  return out as Partial<Settings>;
}

// ── The connection ──
export type Link = 'online' | 'chosen' | 'lost';
export const linkOf = ({ on, chosen }: { readonly on: boolean; readonly chosen: boolean }): Link => (chosen ? 'chosen' : on ? 'online' : 'lost');
