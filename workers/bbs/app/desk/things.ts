// follows: simple, quiet
// What the icons show, on the background and in the home screen: the mark of what is unread, and the shortcuts as rows.
import type { Folder } from '../../src/shapes/mail';
import { OWN } from '../../src/words/links';
import { call } from '../kit/api';
import type { List, Row } from '../kit/controls';
import { conferences, desk, hello, homes, member, quiet, settings, tree, unreadOf } from '../kit/store';
import { drawingOf, GUEST_LEFT, has, LEFT, SYSOP, THINGS, type Target } from './rules';
import { SAY } from './words';

/** What the home screen shows by itself. */
const APART = new Set<string>([OWN.home, OWN.news, SYSOP]);

/** The objects carry the same mark as what they open: a letter, any conference, the News. */
export function unreadIn(key: string): number {
  if (key === 'mail') return desk.get()?.mail.unread ?? 0;
  if (key === 'board') return conferences().reduce((n, c) => n + (c.kind === 'home' || APART.has(c.id) ? 0 : unreadOf(c.id)), 0);
  if (key === 'community') return homes().reduce((n, c) => n + unreadOf(c.id), 0);
  if (key === 'support') return unreadOf(SYSOP);
  if (key === 'news') return unreadOf(OWN.news);
  return 0;
}
/** One choice for the whole window: a command must know on what it acts. */
export const onlyOne = (lists: () => readonly Pick<List, 'choose'>[]) => (mine: () => Pick<List, 'choose'>) => (ids: readonly string[]): void => {
  if (ids.length) for (const one of lists()) if (one !== mine()) one.choose([]);
};
/** One mark for a frame of the screen: several cells change at the same moment. */
export function once(fn: () => void, signal: AbortSignal): () => void {
  let soon = 0;
  return () => { if (soon || signal.aborted) return; soon = requestAnimationFrame(() => { soon = 0; if (!signal.aborted) fn(); }); };
}

let folders: readonly Folder[] = [];
/** A shortcut to a folder shows the mark of the folder. Nothing is asked when there is none. */
export async function askFolders(signal: AbortSignal): Promise<void> {
  if (!desk.get()?.shortcuts.some((s) => s.kind === 'folder')) return;
  try { folders = (await call('GET /api/mail/folders', {}, undefined, { signal })).rows; } catch (e) { if (!signal.aborted) quiet(e); }
}
/** Each shortcut with the name, the drawing and the mark of its original. */
export function aliasRows(): readonly Row[] {
  const chosen = settings().deskIcons, names = new Map([...homes(), ...conferences()].map((c) => [c.id, c])), rooms = tree.get()?.rooms ?? [];
  return (desk.get()?.shortcuts ?? []).map((s): Row => {
    const conference = s.kind === 'conference' ? names.get(s.target) : undefined, folder = s.kind === 'folder' ? folders.find((f) => f.id === s.target) : undefined;
    const thing = s.kind === 'thing' ? THINGS.find((t) => t.key === s.target) : null;
    const name = thing?.label ?? conference?.name ?? folder?.name ?? (s.kind === 'room' ? rooms.find((r) => r.id === s.target)?.name : undefined) ?? s.name;
    const unread = conference ? unreadOf(conference.id) : s.kind === 'thing' ? unreadIn(s.target) : folder?.unread ?? 0;
    return { id: `shortcut:${s.id}`, icon: drawingOf(`shortcut:${s.id}`, conference?.icon ?? s.icon, chosen), unread: unread > 0, cells: [name] };
  });
}
/** The BBS that shows the portal stands there for every member, from their first day. Their own shortcut to it takes its place. */
export const portalRows = (): readonly Row[] => homes().filter((c) => c.home?.portal && hello.get()?.board.portal && !has(desk.get()?.shortcuts ?? [], { kind: 'conference', target: c.id }))
  .map((c): Row => ({ id: `home:${c.id}`, icon: drawingOf(`home:${c.id}`, c.icon, settings().deskIcons), unread: unreadOf(c.id) > 0, cells: [c.name] }));
const own = (target: string): string | null => has(desk.get()?.shortcuts ?? [], { kind: 'thing', target })?.id ?? null;
/** The objects of the left side. Their own shortcut to one takes its place. */
export const leftRows = (): readonly Row[] => THINGS.filter((t) => LEFT.includes(t.key) && own(t.key) === null)
  .map((t): Row => ({ id: `desk:${t.key}`, icon: drawingOf(t.key, t.icon, settings().deskIcons), unread: unreadIn(t.key) > 0, cells: [t.label] }));
export const leftIds = (): ReadonlySet<string> => new Set(LEFT.map((key) => { const id = own(key); return id === null ? `desk:${key}` : `shortcut:${id}`; }));
/** For a guest: the same drawings, and what needs an account says so. */
export const guestRows = (): readonly Row[] => THINGS.filter((t) => GUEST_LEFT.includes(t.key))
  .map((t): Row => ({ id: `desk:${t.key}`, icon: t.icon, cells: [t.label], ...(t.member ? { say: SAY.needs } : {}) }));
/** The Discord server of whoever runs the board stands there for everybody, once the settings of the place say its address. */
export const DISCORD = 'desk:discord';
export const discordRows = (): readonly Row[] => (hello.get()?.board.discord ? [{ id: DISCORD, icon: 'discord', cells: ['Discord'], say: SAY.away }] : []);
/** The icon that stands there without a shortcut, or null. */
export const standing = ({ kind, target }: Target): string | null => (kind === 'thing' && LEFT.includes(target) && own(target) === null ? `desk:${target}` : null);
/** « Create My BBS » stands with the objects of the home screen until this member has one. Then the shortcut of their BBS is on the background. */
export const mayMake = (): boolean => member() && desk.get()?.home === null;
