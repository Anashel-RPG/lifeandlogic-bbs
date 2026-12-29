// follows: proof, rule
// The names, the lists, the answers and the copies of this device.
import { describe, expect, it } from 'vitest';
import type { Folder, LetterRow } from '../../workers/bbs/src/shapes/mail';
import { BLANK, type Held } from '../../workers/bbs/app/mail/pen';
import { cut } from '../../workers/bbs/app/kit/naming';
import { begins, meant } from '../../workers/bbs/app/mail/pick';
import { audienceOf, forwardTitle, quoted } from '../../workers/bbs/app/mail/replies';
import { inside, joined, nextOf, ordered, paths } from '../../workers/bbs/app/mail/rows';
import { allHeld, dropHeld, heldAt, keepHeld, type Shelf } from '../../workers/bbs/app/mail/shelf';
import { COMPOSE, MAIL } from '../../workers/bbs/app/mail/words';

const who = (id: string, name: string) => ({ kind: 'person', id, name }) as const, place = { kind: 'conference', id: 'c1', name: 'News' } as const;
const mara = who('p_mara', 'Mara Chen'), jon = who('p_jon', 'Jon Bell'), jon2 = who('p_jon2', 'Jon Bell'), me = who('p_me', 'Anna Wells');

describe('a name that was typed', () => {
  it('a whole name is the one, whatever its capitals and accents', () => {
    expect(meant('mara chen', [mara, jon])).toEqual({ one: mara });
    expect(meant('Zoe Roy', [who('p_z', 'Zoé Roy')])).toEqual({ one: who('p_z', 'Zoé Roy') });
  });
  it('two people with one name are a choice', () => { expect(meant('Jon Bell', [jon, jon2, mara])).toEqual({ several: [jon, jon2] }); });
  it('a part of a name is never taken for the person', () => { expect(meant('Mara', [mara])).toEqual({ several: [mara] }); expect(meant('zz', [])).toEqual({ nobody: true }); });
  it('each word of a name can be typed first', () => { expect(['mar', 'che', 'ara', 'mara ch'].map((q) => begins('Mara Chén', q))).toEqual([true, true, false, true]); });
  it('several names in one line', () => {
    expect(cut('Mara Chen; Jon Bell, Le')).toEqual({ names: ['Mara Chen', 'Jon Bell'], rest: 'Le' });
    expect(cut('Mara')).toEqual({ names: [], rest: 'Mara' });
    expect(cut('Mara Chen,Jon Bell;')).toEqual({ names: ['Mara Chen', 'Jon Bell'], rest: '' });
  });
});

describe('an answer', () => {
  const letter = { from: { id: 'p_mara', name: 'Mara Chen' }, to: [me, jon], cc: [place, mara] };
  it('to the sender', () => { expect(audienceOf('sender', letter, 'p_me')).toEqual({ to: [mara], cc: [] }); });
  it('to all, each one once and never to oneself', () => { expect(audienceOf('all', letter, 'p_me')).toEqual({ to: [mara, jon], cc: [place] }); });
  it('to the conference', () => { expect(audienceOf('conference', letter, 'p_me')).toEqual({ to: [place], cc: [] }); });
  it('to all of a message that I sent', () => { expect(audienceOf('all', { from: { id: 'p_me', name: 'Anna Wells' }, to: [jon], cc: [] }, 'p_me')).toEqual({ to: [jon], cc: [] }); });
  it('the board, or somebody who left, receives nothing', () => {
    expect(audienceOf('sender', { from: { id: 'board', name: 'The board' }, to: [me], cc: [] }, 'p_me').to).toEqual([]);
    expect(audienceOf('sender', { from: { id: null, name: '' }, to: [me], cc: [] }, 'p_me').to).toEqual([]);
  });
  it('the title of a forward is marked once', () => { expect([forwardTitle('Tide'), forwardTitle('Fwd: Tide')]).toEqual(['Fwd: Tide', 'Fwd: Tide']); });
  it('a quote inside a quote takes one more mark', () => { expect(quoted('a\r\n\n> b\n')).toBe('> a\n>\n>> b'); });
});

const row = (id: string, more: Partial<LetterRow> = {}): LetterRow =>
  ({ id, way: 'in', who: 'Mara Chen', subject: id, at: 1, size: 1, unread: false, files: 0, priority: 'normal', folder: 'mailbox', ...more });
const held = (id: string, more: Partial<Held> = {}): Held => ({ id, rev: 1, at: 5, dirty: true, content: { ...BLANK, subject: `mine ${id}`, to: [mara] }, attached: [], ...more });
const waits = (id: string, state: 'waiting' | 'leaving' | 'returned') => ({ id, title: `row ${id}`, to: 'Mara Chen', at: 9, state, draft: { body: '', files: [], priority: 'normal' as const } });

describe('MailBox', () => {
  it('shows one line for one draft, with the words of this device', () => {
    const all = joined([row('d1', { way: 'draft' }), row('l1')], [held('d1')], []);
    expect(all.map((r) => [r.id, r.subject, r.here ?? false])).toEqual([['d1', 'mine d1', true], ['l1', 'l1', false]]);
  });
  it('shows a message that waits or came back, above its draft', () => {
    const all = joined([row('l1')], [held('w1'), held('w2')], [waits('w1', 'returned'), waits('w2', 'leaving')]);
    expect(all.map((r) => [r.id, r.row])).toEqual([['w1', 'returned'], ['w2', 'waiting'], ['l1', undefined]]);
  });
  it('hides a draft that was discarded and that the board still has', () => { expect(joined([row('d1', { way: 'draft' })], [held('d1', { discarded: true })], [])).toEqual([]); });
  it('a draft that the board has whole is not shown twice',
    () => { expect(joined([row('d1', { way: 'draft', subject: 'board' })], [held('d1', { dirty: false })], []).map((r) => r.subject)).toEqual(['board']); });
  it('sorts what is here without the board', () => {
    const rows = [row('b', { size: 3, at: 1 }), row('a', { size: 2, at: 3 }), row('C', { size: 10, at: 2 })];
    expect(ordered(rows, 'subject', false).map((r) => r.id)).toEqual(['a', 'b', 'C']);
    expect(ordered(rows, 'size', true).map((r) => r.id)).toEqual(['C', 'b', 'a']);
  });
  it('the next unread one comes after the open one, then from the top', () => {
    const rows = [row('1', { unread: true }), row('2'), row('3', { unread: true }), row('4', { unread: true, way: 'out' })];
    expect([nextOf(rows, null)?.id, nextOf(rows, '1')?.id, nextOf(rows, '3')?.id, nextOf(rows, '2')?.id]).toEqual(['1', '3', '1', '3']);
    expect(nextOf([row('1', { unread: true })], '1')).toBeNull();
  });
});
describe('the words of a message that waits', () => {
  it('says « offline » only when the board is not reached', () => {
    expect([/offline/.test(COMPOSE.waits(false)), /offline/.test(COMPOSE.waits(true))]).toEqual([true, false]);
  });
});
describe('the words of the list', () => {
  it('a draft says that nobody receives it yet', () => {
    expect([MAIL.to('Mara Chen, Jon Bell'), MAIL.to('')]).toEqual(['To: Mara Chen, Jon Bell', 'To: nobody yet']);
  });
});
describe('folders', () => {
  const f = (id: string, parent: string | null, count = 1): Folder => ({ id, name: id.toUpperCase(), parent, count, unread: 0 }),
    all = [f('b', null), f('a', null), f('c', 'a'), f('x', 'trash'), f('trash', null)];
  it('the Trash comes last, and only when it holds something', () => {
    expect(inside(all, null).map((x) => x.id)).toEqual(['a', 'b', 'trash']);
    expect(inside([f('trash', null, 0)], null)).toEqual([]);
    expect(inside(all, 'trash').map((x) => x.id)).toEqual(['x']);
  });
  it('says where each one is, and never offers one inside itself', () => {
    expect(paths(all).map((p) => p.path)).toEqual(['A', 'A / C', 'B']);
    expect(paths(all, new Set(['a'])).map((p) => p.path)).toEqual(['B']);
  });
});

describe('the copies of this device', () => {
  const shelf = (): Shelf => {
    const all = new Map<string, string>();
    return { get length() { return all.size; }, key: (i) => [...all.keys()][i] ?? null, getItem: (k) => all.get(k) ?? null, setItem: (k, v) => void all.set(k, v),
      removeItem: (k) => void all.delete(k) };
  };
  it('one entry for each draft, the last written first, and never those of somebody else', () => {
    const box = shelf();
    keepHeld('p1', held('a', { at: 1 }), box); keepHeld('p1', held('b', { at: 2 }), box); keepHeld('p2', held('c'), box);
    expect(allHeld('p1', box).map((d) => d.id)).toEqual(['b', 'a']);
    dropHeld('p1', 'a', box);
    expect([heldAt('p1', 'a', box), heldAt('p1', 'c', box), heldAt('p1', 'b', box)?.content.subject]).toEqual([null, null, 'mine b']);
  });
  it('a full or closed browser says no', () => {
    expect(keepHeld('p1', held('a'), null)).toBe(false);
    expect(keepHeld('', held('a'), shelf())).toBe(false);
    expect(keepHeld('p1', held('a'), { ...shelf(), setItem() { throw new Error('full'); } })).toBe(false);
  });
});
