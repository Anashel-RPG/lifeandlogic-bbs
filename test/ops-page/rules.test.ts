// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { Trouble } from '#hub-core/page/request';
import type { Case } from '../../workers/bbs/src/shapes/ops';
import { REASONS_SAID } from '../../workers/bbs/src/words/letters';
import { cut, daysOf, faultOf, firstNew, itemAfter, joined, looksLikeAddress, lost, noticed, personAt, pointed, readsWhy, refreshed, sameAct, sealStep, targetOf, verdictsFor, waitsFor,
  whose, wordsOf } from '../../workers/bbs/app/ops/rules';
import { REASON, REFUSED } from '../../workers/bbs/app/ops/reasons';
import { wordsFor } from '../../workers/bbs/app/kit/refusals';
import membersCode from '../../workers/bbs/app/ops/members.ts?raw';
import reportCode from '../../workers/bbs/app/ops/report.ts?raw';

const ME = 'p_me', at = (kind: string, given: Record<string, string> = {}, ...chosen: string[]) => ({ kind, given, chosen });
const there = (...where: Parameters<typeof at>) => { const given = pointed(at(...where), ME); return given && targetOf(given); };

describe('what a report is about', () => {
  it('a message, a letter, a line, a file and a profile each give their own target', () => {
    expect(there('post', { id: 'c-1', n: '41' })).toEqual({ kind: 'post', conference: 'c-1', n: 41 });
    expect(there('read', { id: 'l-9' })).toEqual({ kind: 'letter', id: 'l-9' });
    expect(there('person', { id: 'p_mara' })).toEqual({ kind: 'profile', person: 'p_mara' });
    expect(there('room', { id: 'r-1' }, 'line:r-1:88')).toEqual({ kind: 'line', room: 'r-1', n: 88 });
    expect(there('post', { id: 'c-1', n: '41' }, 'file:f-1')).toEqual({ kind: 'file', file: 'f-1', in: { conference: 'c-1', n: 41 } });
    expect(there('read', { id: 'l-9' }, 'file:f-1')).toEqual({ kind: 'file', file: 'f-1', in: { letter: 'l-9' } });
  });
  it('the chosen row comes before the window, and several rows give nothing', () => {
    expect(there('conf', { id: 'c-1' }, 'post:c-1:7')).toEqual({ kind: 'post', conference: 'c-1', n: 7 });
    expect(there('post', { id: 'c-1', n: '41' }, 'person:p_mara')).toEqual({ kind: 'profile', person: 'p_mara' });
    expect(there('mail', {}, 'letter:l-1', 'letter:l-2')).toBeNull();
    expect(there('mail', {}, 'folder:f')).toBeNull();
    expect(there('files', {}, 'file:f-1')).toBeNull();
  });
  it('nobody reports their own profile', () => {
    expect(pointed(at('person', { id: ME }), ME)).toBeNull();
    expect(pointed(at('directory', {}, `person:${ME}`), ME)).toBeNull();
  });
  it('an address written by hand gives no half target', () => {
    const written: readonly Record<string, string>[] = [{}, { kind: 'post', conference: 'c-1', post: '0' }, { kind: 'post', conference: 'c-1', post: '4x' }, { kind: 'letter' },
      { kind: 'line', room: 'r', line: '-1' }, { kind: 'file', file: 'f' }, { kind: 'case', id: '1' }];
    for (const given of written) expect(targetOf(given)).toBeNull();
  });
  it('takes the picture of a welcome, that hangs before the first message, and no message of that number', () => {
    expect(targetOf({ kind: 'file', file: 'f-1', conference: 'c-1', post: '0' })).toEqual({ kind: 'file', file: 'f-1', in: { conference: 'c-1', n: 0 } });
    expect(targetOf({ kind: 'post', conference: 'c-1', post: '0' })).toBeNull();
  });
});

describe('the acts of the operator', () => {
  const about = { id: 'p_mara', name: 'Mara Chen' }, post = { kind: 'post', conference: 'c-1', n: 1 } as const;
  const one = (more: Partial<Case> = {}) => verdictsFor({ state: 'open', target: post, about, ...more });
  it('a sealed case takes no decision', () => { expect(one({ state: 'sealed' })).toEqual([]); });
  it('an item is folded when it stands, and shown again when it is folded', () => {
    expect(one()).toEqual(['nothing', 'fold', 'remove', 'suspend', 'ban', 'seal']);
    expect(one({ folded: true })).toEqual(['nothing', 'restore', 'remove', 'suspend', 'ban', 'seal']);
    expect(one({ target: { kind: 'letter', id: 'l' } })).not.toContain('fold');
  });
  it('somebody who left cannot be suspended, and a decided case can be judged again', () => {
    expect(one({ about: { id: null, name: '' } })).toEqual(['nothing', 'fold', 'remove', 'seal']);
    expect(one({ state: 'closed' })).toContain('nothing');
  });
  it('an item sealed with another case leaves the acts on the member only', () => {
    expect(one({ withheld: true })).toEqual(['nothing', 'suspend', 'ban']);
    expect(one({ withheld: true, folded: true, state: 'closed' })).toEqual(['nothing', 'suspend', 'ban']);
    expect(one({ withheld: true, about: { id: null, name: '' } })).toEqual(['nothing']);
  });
  it('the operator knows who receives the reason before writing it', () => {
    const open = { about };
    expect([readsWhy(open, undefined), readsWhy(open, 'remove'), readsWhy(open, 'suspend')]).toEqual(['both', 'both', 'both']);
    expect([readsWhy(open, 'nothing'), readsWhy({ ...open, folded: true }, 'nothing'), readsWhy({ ...open, removed: true }, 'nothing')]).toEqual(['reporter', 'both', 'both']);
    expect(readsWhy({ ...open, withheld: true, folded: true }, 'nothing')).toBe('reporter');
    expect([readsWhy({ ...open, about: { id: null, name: '' } }, 'remove'), readsWhy(open, 'seal')]).toEqual(['reporter', 'nobody']);
  });
  it('closing a report says when it shows the item again', () => {
    const said = (more: object) => wordsOf({ target: post, ...more }, 'nothing');
    expect([said({}), said({ folded: true }), said({ removed: true }), said({ withheld: true, removed: true })]).toEqual(['nothing', 'shows', 'shows', 'nothing']);
  });
  it('a removed item can be shown again', () => {
    expect(one({ removed: true })).toEqual(['nothing', 'restore', 'fold', 'suspend', 'ban', 'seal']);
    expect(one({ removed: true, target: { kind: 'letter', id: 'l' } })).toEqual(['nothing', 'restore', 'suspend', 'ban', 'seal']);
  });
  it('an item whose words have left the board closes or its author is judged, and nothing says that it comes back', () => {
    for (const more of [{ folded: true, left: true }, { removed: true, left: true }] as const) {
      expect(one(more)).toEqual(['nothing', 'suspend', 'ban', 'seal']);
      expect([wordsOf({ target: post, ...more }, 'nothing'), readsWhy({ about, ...more }, 'nothing')]).toEqual(['nothing', 'reporter']);
    }
  });
  it('to remove one file says that the whole message goes, and to fold a line says that nobody reads it', () => {
    const file = { kind: 'file', file: 'f', in: { letter: 'l' } } as const, line = { kind: 'line', room: 'r', n: 1 } as const;
    expect([wordsOf({ target: file }, 'remove'), wordsOf({ target: post }, 'remove'), wordsOf({ target: line }, 'fold'), wordsOf({ target: post }, 'fold')])
      .toEqual(['whole', 'remove', 'line', 'fold']);
  });
  it('a refusal says that the text is gone, that the member is barred, or that they are an operator', () => {
    const said = (why: string): string => wordsFor(new Trouble('refused', 'CHANGED', { status: 409, data: { error: 'CHANGED', why } }), REFUSED);
    expect([said('old').includes('has left the board'), said('barred').includes('This member is barred.'), said('kept').includes('This member is an operator.')]).toEqual([true, true, true]);
  });
  it('a reason of one or two letters is stopped here, as the board refuses it', () => {
    expect(['', 'No', 'Yes', 'A threat.'].map((why) => faultOf(why, 'none', 'short'))).toEqual(['none', 'short', '', '']);
  });
  it('the words stay after a decision, and leave once the item is sealed', () => {
    const was = { title: 'Re: The red buoy', text: 'Stay out.', around: [], files: [] };
    expect(itemAfter({ state: 'closed', item: null }, was)).toBe(was);
    expect(itemAfter({ state: 'sealed', item: null }, was)).toBeNull();
    expect(itemAfter({ state: 'closed', item: null, withheld: true }, was)).toBeNull();
  });
  it('a case with no item says why, and the seal comes before the age', () => {
    const closed = { item: null, state: 'closed' } as const;
    expect(lost({ ...closed, aged: true })).toBe('aged');
    expect(lost({ ...closed, aged: true, withheld: true })).toBe('withheld');
    expect(lost({ item: null, state: 'open' })).toBe('gone');
    expect(lost({ item: null, state: 'sealed' })).toBeNull();
    expect(lost({ item: { title: '', text: 'a', around: [], files: [] }, state: 'open' })).toBeNull();
  });
  it('an act on an account needs one person, and never the operator', () => {
    expect(personAt(at('members', {}, 'person:p_mara'), ME)).toBe('p_mara');
    expect(personAt(at('person', { id: 'p_mara' }), ME)).toBe('p_mara');
    expect(personAt(at('members', {}, `person:${ME}`), ME)).toBeNull();
    expect(personAt(at('members', {}, 'person:a', 'person:b'), ME)).toBeNull();
    expect(personAt(at('person', { id: 'p_mara' }, 'case:k'), ME)).toBeNull();
  });
  it('the name of a person comes from the board for this number, or there is no name', () => {
    const mara = { id: 'p_mara', name: 'Mara Chen' }, jon = { id: 'p_jon', name: 'Jon Bell' };
    expect([whose('p_mara', mara, undefined), whose('p_mara', null, mara), whose('p_mara', { ...mara, name: 'Mara C.' }, mara)?.name]).toEqual([mara, mara, 'Mara C.']);
    expect([whose('p_mara', null, undefined), whose('p_mara', jon, undefined), whose('p_mara', null, jon), whose('', null, undefined)]).toEqual([null, null, null, null]);
  });
  it('no window shows a name that its address gives', () => {
    for (const code of [membersCode, reportCode]) { expect(code).toContain('win.given'); expect(code).not.toMatch(/given(\??\.name|\[['"]name)|\bname\b[^=\n]*\} = win\.given/); }
  });
  it('no end date is no number of days', () => { expect([daysOf('7'), daysOf('none'), daysOf('0'), daysOf('-3')]).toEqual([7, undefined, undefined, undefined]); });
  it('the notice to the police is never later than now', () => {
    const now = new Date('2026-12-16T09:30').getTime();
    expect(noticed('2026-12-16', '09:15', now)).toBe(now - 15 * 60_000);
    expect(noticed('2026-12-16', '09:31', now)).toBeNull();
    expect(noticed('', '09:15', now)).toBeNull();
    expect(noticed('2026-12-16', '', now)).toBeNull();
  });
});

describe('a sealed case and a barred address', () => {
  it('the notice comes first, then the copy, and the same copy for one hour', () => {
    const facts = { noticed: 10, ends: 99, given: null, files: [] }, given = { at: 20, print: 'x', again: 80 };
    expect([sealStep(undefined, 50), sealStep({ ...facts, noticed: null }, 50), sealStep(facts, 50)]).toEqual(['notice', 'notice', 'copy']);
    expect([sealStep({ ...facts, given }, 79), sealStep({ ...facts, given }, 80)]).toEqual(['again', 'done']);
  });
  it('half an address is not sent', () => {
    expect(['rower@example.com', 'a.b+c@mail.example.test'].every(looksLikeAddress)).toBe(true);
    expect(['', 'rower', 'rower@', '@example.com', 'rower@example', 'two rowers@example.com', ['a', 'b', 'example.com'].join('@')].some(looksLikeAddress)).toBe(false);
  });
});

describe('what is sent and what is listed', () => {
  it('a conference that nobody runs says so, and never says 0 messages', () => {
    const words = (n: number): string => `${n} messages`;
    expect(waitsFor({ pending: 0, unled: true }, words, 'no controller')).toBe('no controller');
    expect(waitsFor({ pending: 2, unled: true }, words, 'no controller')).toBe('no controller, 2 messages');
    expect(waitsFor({ pending: 2 }, words, 'no controller')).toBe('2 messages');
  });
  it('the same act sent again keeps its name, and other words take a new one', () => {
    let n = 0;
    const name = sameAct(() => `n${++n}`), first = name({ why: 'a' });
    expect(name({ why: 'a' })).toBe(first);
    expect(name({ why: 'b' })).not.toBe(first);
  });
  it('a row that comes with two pages stays once, with its last content', () => {
    expect(joined([{ id: 'a', v: 1 }, { id: 'b', v: 1 }], [{ id: 'b', v: 2 }, { id: 'c', v: 1 }], (r) => r.id)).toEqual([{ id: 'a', v: 1 }, { id: 'b', v: 2 }, { id: 'c', v: 1 }]);
  });
  it('the first page asked again keeps the older rows, and drops what left it', () => {
    const rows = (ids: string, v = 1) => [...ids].map((id) => ({ id, v })), key = (r: { id: string }): string => r.id, ids = (all: readonly { id: string }[]): string => all.map(key).join('');
    expect(refreshed(rows('abcdef'), rows('abc', 2), key)).toEqual([...rows('abc', 2), ...rows('def')]);
    expect(ids(refreshed(rows('abcdef'), rows('xab'), key))).toBe('xabcdef');
    expect(ids(refreshed(rows('abcdef'), rows('acd'), key))).toBe('acdef');
    expect(ids(refreshed(rows('abcdef'), rows('abc'), key, (r) => r.id === 'e'))).toBe('abcdf');
  });
  it('the focus goes to the first row that a new page brought', () => {
    expect(firstNew(['a', 'b'], ['b', 'c', 'd'], (r) => r)).toBe('c');
    expect(firstNew(['a', 'b'], ['b'], (r) => r)).toBeNull();
  });
  it('a long line of chat is cut, and says so', () => { expect([cut('two\n words'), cut('abcdef', 4)]).toEqual(['two words', 'abc…']); });
  it('a reason has the same words here and in the letters', () => { expect(REASON).toEqual(Object.fromEntries(Object.entries(REASONS_SAID).map(([key, said]) => [key, said.en]))); });
});
