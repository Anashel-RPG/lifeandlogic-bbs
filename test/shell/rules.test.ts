import { describe, expect, it } from 'vitest';
import type { Command, Place, Rect } from '../../workers/bbs/app/kit/types';
import { addressOf, apart, beside, cycled, inside, inSight, isAlone, keyOf, lastWords, litOf, opensAt, runOnce, sizedBy, sizeOf, shelf, splitAt, stacked, startsAgain, staysFor, stepIn, tiled,
  whoActs } from '../../workers/bbs/app/shell/rules';

const BOARD = { width: 1280, height: 800 }, SMALL = { width: 710, height: 500, top: 44 };
const over = (a: Rect, b: Rect): boolean => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const within = ([x, y, w, h]: Rect, { width, height, top = 25 }: { width: number; height: number; top?: number }): boolean => x >= 0 && y >= top && x + w <= width && y + h <= height;

describe('the place of a window', () => {
  it('is never out of the board, whatever was kept or asked', () => {
    for (const board of [BOARD, SMALL]) for (const rect of [[-900, -900, 400, 300], [9000, 9000, 400, 300], [0, 0, 9000, 9000], [50, 780, 10, 10]] as Rect[]) expect(within(inside(rect, board),
      board), String(rect)).toBe(true);
  });
  it('stays while the corner moves, and keeps a least size', () => {
    expect(sizedBy([100, 100, 400, 300], 50, 20, BOARD)).toEqual([100, 100, 450, 320]);
    expect(sizedBy([100, 100, 400, 300], -900, -900, BOARD)).toEqual([100, 100, 320, 192]);
    expect(sizedBy([1000, 100, 200, 300], 900, 900, BOARD)).toEqual([1000, 100, 280, 700]);
  });
  it('goes a little lower when another window has the same one', () => {
    expect(apart([10, 40, 400, 300], [[10, 40, 400, 300], [32, 62, 100, 100]], BOARD)).toEqual([54, 84, 400, 300]);
  });
  it('goes out from behind the Desktop that hides it whole, and stays when a part of it shows or when there is no room', () => {
    const desktop: Rect = [63, 66, 716, 520], over: Rect[] = [desktop], hidden: Rect[] = [[190, 112, 548, 419], [206, 167, 554, 320], [218, 201, 526, 257], [222, 177, 512, 291]];
    for (const rect of hidden) {
      const at = beside(rect, over, BOARD);
      expect([inSight(rect, over), inSight(at, over), within(at, BOARD), at[2], at[3]], String(rect)).toEqual([false, true, true, rect[2], rect[3]]);
      over.push(at);
    }
    const board: Rect = [130, 126, 686, 340], settings = hidden[0]!;
    expect([beside(board, [desktop], BOARD), beside(settings, [[0, 25, 1280, 775]], BOARD)]).toEqual([board, settings]);
    // Its right side is out from behind the Desktop. Another window covers that side too, as windows do, and this one stays in its place.
    expect(beside(board, [desktop, [94, 100, 788, 498]], BOARD)).toBe(board);
  });
  it('leaves room for the list under the divider', () => { expect([splitAt(10, 500), splitAt(200, 500), splitAt(900, 500), splitAt(900, 100)]).toEqual([52, 200, 332, 52]); });
});
describe('all the windows at once', () => {
  it('tiles without one over another, from one window to nine', () => {
    for (const board of [BOARD, SMALL]) for (let n = 1; n <= (board === BOARD ? 9 : 4); n++) {
      const made = tiled(n, board);
      expect(made).toHaveLength(n);
      made.forEach((a, i) => { expect(within(a, board)).toBe(true); made.slice(i + 1).forEach((b) => expect(over(a, b), `${n}: ${a} ${b}`).toBe(false)); });
    }
  });
  it('stacks with each title in view', () => { const made = stacked(6, BOARD); expect(new Set(made.map(([x]) => x)).size).toBe(6); expect(made.every((r) => within(r, BOARD))).toBe(true); });
  it('turns: the one behind all the others comes to the front, and all come once', () => {
    let now = ['a', 'b', 'c'];
    const fronts = [1, 2, 3].map(() => { now = cycled(now); return now.at(-1); });
    expect(fronts).toEqual(['a', 'b', 'c']);
  });
  it('gives each minimized window a place of its own', () => {
    const taken: Rect[] = [];
    for (let i = 0; i < 8; i++) taken.push(shelf(taken, SMALL, [240, 28]));
    taken.forEach((a, i) => taken.slice(i + 1).forEach((b) => expect(over(a, b)).toBe(false)));
  });
});
describe('what a window is', () => {
  it('has one key for each conference, room, folder and draft, and one for each other kind', () => {
    expect([keyOf('conf', { id: 'c-1' }), keyOf('compose', { id: 'd-2' }), keyOf('compose', {}), keyOf('read', { id: 'l-1' }), keyOf('post', { id: 'c-1', n: '41' })]).toEqual(['conf-c-1',
      'compose-d-2', 'compose', 'read', 'post']);
    expect(keyOf('conf', { id: '"><b>' })).toBe('conf-___b_');
  });
  it('opens at its address, and the way back after the sign-in is the same address', () => {
    expect(opensAt('/c/c-7f/41', '')).toEqual({ kind: 'post', given: { id: 'c-7f', n: '41' } });
    for (const [kind, given] of [['post', { id: 'c-7f', n: '41' }], ['conf', { id: 'c-7f' }], ['read', { id: 'l-9' }], ['mail', {}]] as const) { const [path = '', hash = ''] = addressOf(kind,
      given).split('#'); expect(opensAt(path, `#${hash}`)).toEqual({ kind, given }); }
    expect([opensAt('/', ''), opensAt('/c/../x', ''), opensAt('/', '#open=<b>')]).toEqual([null, null, null]);
  });
  it('opens at the plain addresses that people share, and at no other', () => {
    for (const [path, kind, given] of [['/news', 'conf', { id: 'c-headlines' }], ['/board/introduce-yourself', 'conf', { id: 'c-arrivals' }], ['/news/4', 'post', { id: 'c-headlines', n: '4' }], ['/board', 'board', {}], ['/board/new-users', 'conf', { id: 'c-arrivals' }],
      ['/board/Arrivals/', 'conf', { id: 'c-arrivals' }], ['/board/support/12', 'post', { id: 'c-frontdesk', n: '12' }], ['/user-guide', 'guide', {}], ['/user-guide/7', 'guide', { n: '7' }],
      ['/chat', 'chat', {}], ['/bbs/the-night-pier', 'home', { name: 'the-night-pier' }], ['/bbs/%ED%95%9C%EA%B5%AD', 'home', { name: '한국' }]] as const) expect(opensAt(path, ''), path).toEqual({ kind, given });
    for (const path of ['/board/nowhere', '/board/constructor', '/constructor', '/board/chat', '/chat/7', '/news/0', '/board/news/x', '/bbs/%E0%A4%A', '/bbs', '/new-users']) expect(opensAt(path, ''), path).toBeNull();
  });
  it('is drawn for a phone under 700 pixels', () => { expect([375, 699, 700, 959, 960].map((width) => sizeOf({ width, height: 800 }))).toEqual(['phone', 'phone', 'tablet', 'tablet', 'wide']); });
});
describe('somebody leaves, or comes', () => {
  const who = (id: string, standing = 'member') => ({ id, standing }), mara = who('p-1');
  it('starts the page again when the session of a member is over, or when somebody else has one', () => {
    for (const now of [null, who('p-2'), who('p-1', 'suspended'), who('', 'suspended')]) expect(startsAgain(mara, now), JSON.stringify(now)).toBe(true);
    for (const [was, now] of [[null, mara], [null, null], [mara, mara], [who('p-1', 'new'), mara], [who('p-1', 'suspended'), mara]] as const) {
      expect(startsAgain(was, now), JSON.stringify([was, now])).toBe(false);
    }
  });
  it('leaves no window when a session is over, not even the letter that is being typed', () => {
    for (const kind of ['compose', 'mail', 'login', 'join']) for (const typed of [true, false]) expect(staysFor(kind, { ended: true, link: false, typed }), kind).toBe(false);
  });
  it('keeps what a visitor typed while they sign in, and the card of a link that is opening', () => {
    const at = { ended: false, link: false, typed: true }, opening = { ended: true, link: true, typed: true };
    expect([staysFor('search', at), staysFor('search', { ...at, typed: false }), staysFor('login', at), staysFor('join', at)]).toEqual([true, false, false, false]);
    expect([staysFor('login', opening), staysFor('compose', opening)]).toEqual([true, false]);
  });
  it('tells one text that is lost before the ones that are saved', () => {
    expect([lastWords([]), lastWords(['', '']), lastWords(['', 'saved']), lastWords(['saved', 'lost', ''])]).toEqual(['', '', 'saved', 'lost']);
  });
});
describe('which command acts', () => {
  const at: Place = { win: null, kind: 'mail', given: {}, chosen: [], from: null };
  const make = (name: string, can: () => boolean): Command => ({ name, can, run: () => undefined });
  it('takes the first one that can, and one that fails cannot', () => {
    const broken = make('reply', () => { throw new Error('invented'); }), no = make('reply', () => false), yes = make('reply', () => true);
    expect(whoActs([broken, no, make('send', () => true), yes], 'reply', at)).toBe(yes);
    expect(whoActs([broken, no], 'reply', at)).toBeNull();
  });
  it('runs once for the same thing until it has finished, and can run another one of its name', async () => {
    const waits: (() => void)[] = [], slow: Command = { name: 'reply', can: () => true, run: () => new Promise<void>((ok) => { waits.push(ok); }) }, first = runOnce(slow, at);
    await runOnce(slow, at);
    expect(waits.length, 'a second press').toBe(1);
    void runOnce(slow, { ...at, chosen: ['letter:2'] });
    expect(waits.length, 'another letter').toBe(2);
    waits[0]!();
    await first;
    void runOnce(slow, at);
    expect(waits.length, 'once the first one has finished').toBe(3);
    let inside = 0;
    await runOnce({ name: 'reply', can: () => true, run: () => runOnce({ name: 'reply', can: () => true, run: () => { inside++; } }, at) }, at);
    expect(inside).toBe(1);
  });
  it('has one line of a menu lit: the one under a mouse that moved, else the one that the keys reached', () => {
    expect([litOf(4, 1), litOf(0, 3), litOf(-1, 1), litOf(-1, -1)]).toEqual([4, 0, 1, -1]);
  });
  it('leaves a menu alone when a key only changes the others, since Ctrl silences the voice of a screen reader', () => {
    for (const key of ['Control', 'Alt', 'AltGraph', 'Meta', 'Shift']) expect(isAlone(key), key).toBe(true);
    for (const key of ['c', 'Escape', 'Enter', 'ArrowDown', 'F10', 'Tab', ' ']) expect(isAlone(key), key).toBe(false);
  });
  it('moves in a menu by arrows, ends and letters', () => {
    const names = ['Open', 'Close', 'Copy'];
    expect([stepIn(names, 2, 'ArrowDown'), stepIn(names, 0, 'ArrowUp'), stepIn(names, 1, 'Home'), stepIn(names, 0, 'End'), stepIn(names, 1, 'c'), stepIn(names, 0, 'x'),
      stepIn(names, 0, 'F10')]).toEqual([0, 2, 0, 2, 2, null, null]);
  });
});
