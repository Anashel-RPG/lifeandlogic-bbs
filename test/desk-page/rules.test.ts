// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../workers/bbs/art/roles';
import {
  changeOf, drawingOf, found, GUEST_LEFT, has, insideOf, linkOf, onlyShortcuts, PAGE, pageOf, sheetOf, shelfOf, shortName, targetOf, targetsAt, THINGS, topOf, windowOf, withDrawing, type Leaf,
} from '../../workers/bbs/app/desk/rules';
import type { Settings } from '../../workers/bbs/src/shapes/desk';

const leaf = (id: string, more: Partial<Leaf> = {}): Leaf => ({ id, name: id, parent: null, icon: 'board', kind: 'talk', order: 1, closed: false, ...more });

describe('the drawing of an object', () => {
  it('the twelve objects have a drawing that exists, and each one its own name', () => {
    expect(THINGS).toHaveLength(12);
    expect(new Set(THINGS.map((t) => t.key)).size).toBe(12);
    expect(THINGS.map((t) => t.label)).toEqual(['MailBox', 'Bulletin Boards', 'Community', 'News', 'Directory', 'File Library', 'Public Chat', 'Calendar', 'Find', 'Session Status', 'Support', 'Help']);
    for (const t of THINGS) expect(ROLES.some((r) => r.key === t.icon), t.key).toBe(true);
  });
  it('a visitor opens the conferences, News, Find, Support and Help, and every other object says that it needs an account', () => {
    expect(THINGS.filter((t) => !t.member).map((t) => t.key)).toEqual(['board', 'news', 'search', 'support', 'help']);
  });
  it('a guest has the boards and Community at the left, and no MailBox', () => {
    expect(GUEST_LEFT).toEqual(['board', 'community']);
  });
  it('the name of the board keeps one line under its icon', () => {
    expect([shortName('Life and Logic BBS'), shortName('Harbour'), shortName('Sandy BBS')]).toEqual(['Life & Logic', 'Harbour', 'Sandy']);
  });
  it('a chosen drawing shows, and one that left the list gives the first one back', () => {
    expect(drawingOf('mail', 'mail', {})).toBe('mail');
    expect(drawingOf('mail', 'mail', { mail: 'modem' })).toBe('modem');
    expect(drawingOf('mail', 'mail', { mail: 'a-drawing-that-left' })).toBe('mail');
    // A name that every object of the language has is no drawing.
    expect(drawingOf('constructor', 'news', {})).toBe('news');
    expect(drawingOf('shortcut:s-1', 'also-gone', {})).toBe('document');
  });
  it('one change keeps the drawings of the others, and the first drawing leaves the list', () => {
    const had = { board: 'network', 'shortcut:s-1': 'modem' };
    expect(withDrawing(had, 'mail', 'mail', 'inbox')).toEqual({ ...had, mail: 'inbox' });
    expect(withDrawing({ ...had, mail: 'inbox' }, 'mail', 'mail', 'mail')).toEqual(had);
    expect(withDrawing(had, 'mail', 'mail', 'no-such-drawing')).toEqual(had);
    expect(had).toEqual({ board: 'network', 'shortcut:s-1': 'modem' });
  });
  it('the pages hold each drawing once, in the order of the list', () => {
    const last = sheetOf('', 0).last, all = Array.from({ length: last + 1 }, (_, page) => sheetOf('', page).rows).flat();
    expect(all).toEqual(ROLES);
    expect(sheetOf('', 0).rows).toHaveLength(PAGE);
    expect(sheetOf('', 999).page).toBe(last);
    expect(sheetOf('', -3).page).toBe(0);
    for (const key of ['mail', 'modem', ROLES.at(-1)!.key]) expect(sheetOf('', pageOf(key)).rows.map((r) => r.key)).toContain(key);
  });
  it('a word is found in the name, the key and the category, whatever its case', () => {
    expect(found('MODEM').map((r) => r.key)).toContain('modem');
    expect(found('  calendar ').length).toBeGreaterThan(1);
    expect(found('Cálendar')).toEqual(found('calendar'));
    expect(sheetOf('zzzz', 4)).toEqual({ rows: [], count: 0, page: 0, last: 0 });
  });
});

describe('the tree', () => {
  const all = [
    leaf('files', { kind: 'library' }), leaf('news', { kind: 'news' }), leaf('b', { order: 2 }), leaf('a', { order: 1 }), leaf('inside', { parent: 'a' }),
    leaf('night', { parent: 'hidden-from-me', closed: true, order: 9 }),
  ];
  it('a closed conference shows at the first level when its parent is hidden from this person', () => {
    expect(topOf(all).map((l) => l.id)).toEqual(['a', 'b', 'night', 'news', 'files']);
  });
  it('the boards appear in order, without Support, the others of Home or Language Rooms', () => {
    const boards = ['c-newuser', 'c-oldboards', 'c-world', 'c-games', 'c-madebymembers', 'c-other', 'c-another', 'c-languages', 'c-frontdesk'];
    const languages = ['en', 'fr', 'ja', 'ko', 'es', 'it'].map((lang) => leaf(`c-lang${lang}`, { parent: 'c-languages' }));
    const tree = [leaf('c-library', { kind: 'library' }), ...['c-news', 'c-bulletins', 'c-headlines'].map((id) => leaf(id, { kind: 'news' })), ...languages,
      ...boards.map((id, order) => leaf(id, { order })).reverse()];
    const chat = { id: 'r-main', name: 'Public Chat', about: '', here: 1 };
    expect(shelfOf(tree, [chat]).map((e) => ('room' in e ? e.room.id : e.leaf.id))).toEqual(boards.filter((id) => id !== 'c-frontdesk'));
    expect(insideOf(tree, 'c-languages')).toEqual(['c-languages', ...languages.map((c) => c.id)]);
  });
  it('the icons are the talk, the rooms, then News and the library', () => {
    const room = { id: 'r-public', name: 'Public Chat', about: '', here: 0 };
    expect(shelfOf(all, [room]).map((e) => ('room' in e ? e.room.id : e.leaf.id))).toEqual(['a', 'b', 'night', 'r-public', 'news', 'files']);
  });
  it('no BBS stands among them, nor what is inside one', () => {
    const homes = [leaf('z-home', { kind: 'home', name: 'Zoe' }), leaf('a-home', { kind: 'home', name: 'Ana', order: 0 }), leaf('room-of-ana', { parent: 'a-home' })];
    expect(shelfOf([...homes, ...all], []).map((e) => ('room' in e ? e.room.id : e.leaf.id))).toEqual(['a', 'b', 'night', 'news', 'files']);
  });
  it('an icon speaks for all that is inside its conference, at any depth', () => {
    const deep = [leaf('deeper', { parent: 'inside' }), ...all];
    expect([...insideOf(deep, 'a')].sort()).toEqual(['a', 'deeper', 'inside']);
    expect(insideOf(deep, 'b')).toEqual(['b']);
    // A conference that is its own parent, by mistake, is counted once.
    expect(insideOf([leaf('loop', { parent: 'loop' })], 'loop')).toEqual(['loop']);
  });
});

describe('shortcuts', () => {
  it('a conference, a room, a person and a folder can go to the Desktop, and nothing else', () => {
    expect(targetOf('conf:c-1')).toEqual({ kind: 'conference', target: 'c-1' });
    expect(['room:r', 'person:p', 'folder:f'].map((i) => targetOf(i)?.kind)).toEqual(['room', 'person', 'folder']);
    for (const no of ['letter:1', 'post:c:1', 'conf:', 'conf', '', undefined, 'constructor:x']) expect(targetOf(no), String(no)).toBeNull();
  });
  it('it opens the window of its original', () => {
    expect(windowOf({ kind: 'conference', target: 'c-1' })).toEqual({ kind: 'conf', given: { id: 'c-1' } });
    for (const item of ['conf:c', 'room:r', 'person:p', 'folder:f']) { const w = windowOf(targetOf(item)!); expect(`${w.kind}:${w.given.id}`).toBe(item); }
  });
  it('the command acts on the chosen rows, or on the window when nothing is chosen', () => {
    expect(targetsAt([], 'conf', 'c-1')).toEqual([{ kind: 'conference', target: 'c-1' }]);
    expect(targetsAt(['conf:c-2', 'room:r'], 'board', undefined)).toHaveLength(2);
    // A post is chosen in the window of a conference: the command would act on something that nobody pointed at.
    expect(targetsAt(['post:c-1:4'], 'conf', 'c-1')).toEqual([]);
    expect(targetsAt(['conf:c-2', 'letter:3'], 'board', undefined)).toEqual([]);
    expect(targetsAt([], 'mail', undefined)).toEqual([]);
  });
  it('« Remove » acts only when every chosen thing is a shortcut', () => {
    expect(onlyShortcuts(['shortcut:s-1', 'shortcut:s-2'])).toEqual(['s-1', 's-2']);
    expect(onlyShortcuts(['shortcut:s-1', 'conf:c-1'])).toEqual([]);
    expect(onlyShortcuts([])).toEqual([]);
  });
  it('the same thing is found again, whatever its name became', () => {
    const one = { id: 's-1', kind: 'conference', target: 'c-1', name: 'Old name', icon: 'board' } as const;
    expect(has([one], { kind: 'conference', target: 'c-1' })).toBe(one);
    expect(has([one], { kind: 'room', target: 'c-1' })).toBeNull();
  });
});

describe('settings', () => {
  const now: Settings = {
    look: 'stripes', icons: 'workshop', lang: 'en', remember: true, single: false, autoplay: false, ownLook: false, sound: false, textSize: 100,
    zone: 'America/Toronto', listed: true, online: true, chat: true, deskIcons: {},
  };
  it('Save sends only what differs', () => {
    expect(changeOf(now, { icons: now.icons, look: now.look, remember: now.remember, textSize: String(now.textSize), chat: now.chat })).toEqual({});
    expect(changeOf(now, { icons: 'enamel', single: true, autoplay: false, ownLook: false, textSize: '130', zone: '' })).toEqual({ icons: 'enamel', single: true, textSize: 130, zone: '' });
    // A field that the page does not show, as for a visitor, changes nothing.
    expect(changeOf(now, {})).toEqual({});
  });
  it('a size that is not offered is not sent', () => { expect(changeOf(now, { textSize: '900' })).toEqual({}); expect(changeOf(now, { textSize: '' })).toEqual({}); });
  it('nobody can be invited to a chat while they do not show that they are here', () => {
    expect(changeOf(now, { online: false, chat: true })).toEqual({ online: false, chat: false });
    expect(changeOf({ ...now, online: false, chat: false }, { online: false, chat: true })).toEqual({});
    expect(changeOf({ ...now, online: false, chat: false }, { online: true, chat: true })).toEqual({ online: true, chat: true });
  });
  it('the choice of the person is said before the state of the network', () => {
    const said = ([[true, false], [false, false], [false, true], [true, true]] as const).map(([on, chosen]) => linkOf({ on, chosen }));
    expect(said).toEqual(['online', 'lost', 'chosen', 'chosen']);
  });
});
