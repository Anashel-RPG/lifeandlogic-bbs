// follows: simple
// Which commands each menu holds, for each look. A dash is a line. The model's own commands keep the model's order.
import type { Look } from '../../src/shapes/base';
import { MENUS } from './words';

export interface Menu { readonly name: string; readonly rows: readonly string[] }
export interface Who { readonly member: boolean; readonly staff: boolean }

const FILE = 'open - desktop mail files search - new-folder new-conference - make-home open-home edit-home - attach download - export leave - close sign-out';
const EDIT = 'undo redo - select copy - move delete restore';
const MESSAGE = 'compose reply send flag history - reply-sender reply-conference reply-all quote forward - next-thread prev-thread - save-draft keep discard unsend - report';
const CONFERENCE = 'board community next access - post announce about read-all shortcut join-home edit-this-home leave-conference - approve refuse remove';
const SERVICE = 'directory chat profile settings offline - new-room invite accept maybe decline leave-room - block unblock blocked listed reports - session end-session';
const STAFF = '- console members log edit-board - notice suspend unsuspend';
const VIEW = 'calendar session icons move-icon icons-back - new-date today day week month - sort letter-keys menus';
const PLACES = '- move-window size-window zoom';
const ALL = 'arrange tile stack cycle restore-positions';

/** Stripes has no Window menu, as in the model: its windows are under View. */
export function menusOf(look: Look, { member, staff }: Who): readonly Menu[] {
  const file = member ? FILE : FILE.replace('sign-out', 'login'), service = staff ? `${SERVICE} ${STAFF}` : SERVICE;
  const bar: [string, string][] = [[MENUS.file, file], [MENUS.edit, EDIT], [MENUS.message, MESSAGE], [MENUS.board, CONFERENCE], [MENUS.service, service]];
  if (look === 'stripes') bar.push([MENUS.view, `${VIEW} ${PLACES} shade - ${ALL}`]);
  else bar.push([MENUS.view, VIEW], [MENUS.window, `arrange desktop mail board - ${ALL.replace('arrange ', '')} ${PLACES} min`]);
  bar.push([MENUS.help, 'help guide sysop']);
  return bar.map(([name, rows]) => ({ name, rows: rows.split(/\s+/) }));
}
export const commandsOf = (menus: readonly Menu[]): ReadonlySet<string> => new Set(menus.flatMap((m) => m.rows).filter((row) => row !== '-'));

/** These open the window of the same name when no area says better. */
export const OPENS = ['splash', 'desktop', 'mail', 'files', 'search', 'directory', 'chat', 'board', 'community', 'help', 'profile', 'settings', 'icons', 'calendar', 'session', 'offline',
  'console', 'members', 'log', 'compose', 'export', 'leave', 'login', 'blocked', 'reports', 'guide'] as const;

/** The menu at the left of a title in Early. */
export const WINDOW_MENU = ['move-window', 'size-window', 'min', 'zoom', '-', 'cycle', 'close'] as const;

/** The right button and the long press. Only what the menu bar has too: a test compares them. */
const OF_KIND: Readonly<Record<string, string>> = {
  'desk:guide': 'open move-icon help', home: 'open shortcut - move-icon help',
  desk: 'open shortcut - icons help', 'desk:make-home': 'open help', conf: 'open about access - post read-all shortcut - edit-this-home leave-conference', place: 'open help', site: 'open help', post: 'open reply flag history - forward report - approve refuse remove restore',
    letter: 'open reply flag history - forward move delete report',
  draft: 'open send discard', folder: 'open shortcut - move delete restore', line: 'report - select copy', room: 'open invite leave-room - shortcut',
    person: 'open compose invite shortcut - block unblock report', file: 'open download report', date: 'open accept maybe decline delete',
  session: 'end-session', case: 'open approve refuse', shortcut: 'open edit-this-home - icons move-icon - remove',
};
const ON_TEXT = 'select copy', ON_GROUND = 'make-home open-home edit-home edit-board - icons-back - arrange tile stack cycle';
export function contextOf(item: string | null, inWindow: boolean): readonly string[] {
  const kind = item?.split(':')[0] ?? '';
  return (item ? (OF_KIND[item] ?? OF_KIND[kind] ?? 'open help') : inWindow ? `${ON_TEXT} - close` : ON_GROUND).split(/\s+/);
}
/** These say something only to the person who can do them now, so nobody else reads their name. */
export const ONLY_WHEN: ReadonlySet<string> = new Set(['make-home', 'open-home', 'edit-home', 'edit-this-home', 'join-home', 'edit-board']);
export const CONTEXT_KINDS = Object.keys(OF_KIND);

/** The palette of Early, in the order of the model. */
export const PALETTE = ['compose', 'reply', 'mail', 'next', 'flag', 'search', 'history', 'directory', 'chat', 'files', 'board', 'help'] as const;
/** A command needs an entry here only when its icon has a different name. */
export const DRAWING: Readonly<Record<string, string>> = {
  guide: 'book', community: 'network', sysop: 'telephone', shortcut: 'alias', 'move-icon': 'desktop',
  'make-home': 'desktop', 'open-home': 'desktop', 'edit-home': 'icon-chooser', 'edit-this-home': 'icon-chooser', 'edit-board': 'icon-chooser',
  'join-home': 'door', 'icons-back': 'undo', 'new-date': 'new-event', maybe: 'question', 'new-room': 'channel',
  directory: 'address', history: 'time', session: 'time', attach: 'clip', close: 'stop',
    'next-thread': 'thread-next', 'prev-thread': 'thread-back', 'read-all': 'all-read', 'new-conference': 'board-new', announce: 'news', 'reply-conference': 'reply-forum',
  quote: 'reply-quote', about: 'summary', access: 'permissions', refuse: 'chat-decline', remove: 'alias-remove', report: 'priority', select: 'select-all', restore: 'undelete', keep: 'save',
    'save-draft': 'draft', discard: 'delete', accept: 'approve',
  decline: 'chat-decline', console: 'tools', members: 'users', icons: 'icon-chooser', block: 'locked', unblock: 'unlocked', blocked: 'users', reports: 'priority',
    'end-session': 'logoff', 'sign-out': 'logoff', leave: 'door', move: 'folder', 'leave-room': 'door', 'leave-conference': 'door',
};

/** One letter, with no Ctrl and no ⌘. A browser and a screen reader keep all of theirs. */
export const KEYS: Readonly<Record<string, string>> = {
  desktop: 'D', mail: 'M', search: 'F', close: 'W', open: 'O', compose: 'N', reply: 'R', send: 'E', flag: 'K', history: 'H', next: 'U', 'next-thread': 'T', 'prev-thread': 'P', directory: 'L',
    board: 'B', chat: 'C',
  calendar: 'Y', cycle: 'G', zoom: 'Z', menus: 'A', 'move-window': 'V', 'size-window': 'X',
};
export const commandOfKey = (key: string): string | null => Object.keys(KEYS).find((name) => KEYS[name] === key.toUpperCase()) ?? null;
