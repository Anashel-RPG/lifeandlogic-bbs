// follows: proof
// What the folders of the portal work out: the counts, the order, the filter, the next file, the map, the sentences of a film and the way back.
import { describe, expect, it } from 'vitest';
import { apart, clock, countries, landOf, matches, nextOf, noOf, onMap, saidOf, sentencesOf, shownOf, upsOf, webOf, whereOf, yesOf } from '../../workers/bbs/app/portal/rules';
import type { PortalFile } from '../../workers/bbs/src/shapes/agent';

const file = (id: string, name: string, place: string, votes: PortalFile['votes'], more: Partial<PortalFile> = {}): PortalFile => ({ id, name, by: '', place, year: '1900', text: '', pictures: [], sources: [], at: null, votes, film: null,
  ...more });
const A = file('a', 'The Lamp', 'Réunion, France', { yes: 4, no: 1 }), B = file('b', 'Bells', 'Red Rock, USA', { yes: 9, no: 0 }), C = file('c', 'Zinc Door', 'Nice, France', { yes: 0, no: 0 }, { by: 'Mara Chen' }), ALL = [A, B, C];
const asked = { letters: '', left: false, order: 'votes', mine: {}, now: '' } as const, ids = (files: readonly PortalFile[]): string => files.map((one) => one.id).join('');

describe('the files of a folder', () => {
  it('reads the counts of a story and of an idea, and a file without a vote of this agent', () => {
    expect([yesOf(A), noOf(A), upsOf(A), upsOf(file('i', 'I', '', { ups: 3 }))]).toEqual([4, 1, 0, 3]);
    expect([saidOf(null, A), saidOf({ a: 'no' }, A), saidOf({ a: 'no' }, B), saidOf({}, file('constructor', '', '', { ups: 0 }))]).toEqual([null, 'no', null, null]);
    expect([whereOf(A), whereOf(file('x', '', '', { ups: 0 }, { year: '' }))]).toEqual(['Réunion, France, 1900', '']);
  });
  it('puts the most votes first, or the names in their order', () => {
    expect(ids(shownOf(ALL, asked))).toBe('bac');
    expect(ids(shownOf(ALL, { ...asked, order: 'name' }))).toBe('bac');
    expect(ids(shownOf([C, A], { ...asked, order: 'name' }))).toBe('ac');
  });
  it('finds the beginning of a word, with or without its accents, and the country in full', () => {
    expect(ALL.filter((one) => matches(one, 'reun')).map((one) => one.id)).toEqual(['a']);
    expect(ALL.filter((one) => matches(one, 'UNITED st')).map((one) => one.id)).toEqual(['b']);
    expect(ALL.filter((one) => matches(one, 'chen')).map((one) => one.id)).toEqual(['c']);
    expect(ALL.filter((one) => matches(one, '  ')).length).toBe(3);
    expect(ALL.filter((one) => matches(one, '.*')).length).toBe(0);
  });
  it('keeps the file on screen in the list of those without a vote', () => {
    expect(ids(shownOf(ALL, { ...asked, left: true, mine: { a: 'yes', b: 'no' }, now: 'a' }))).toBe('ac');
    expect(ids(shownOf(ALL, { ...asked, left: true, mine: { a: 'yes', b: 'no' } }))).toBe('c');
  });
  it('goes to the next file without a vote, from this one down, then from the top, then behind the filter', () => {
    const shown = [B, A, C];
    expect(nextOf(ALL, shown, {}, 'a')?.id).toBe('c');
    expect(nextOf(ALL, shown, { c: 'no' }, 'a')?.id).toBe('b');
    expect(nextOf(ALL, shown, {}, 'c')?.id).toBe('b');
    expect(nextOf(ALL, [A], { b: 'yes' }, 'a')?.id).toBe('c');
    expect(nextOf(ALL, shown, { b: 'yes', c: 'no' }, 'a')).toBe(null);
  });
  it('counts the files of each country, the most first', () => { expect(countries(ALL)).toEqual([['France', 2], ['United States', 1]]); });
});

describe('the map', () => {
  it('puts a place on the land, and reads its dots with nothing else in them', () => {
    expect(onMap({ lat: 84, lon: -170 })).toEqual([0, 0]);
    expect(onMap({ lat: 0, lon: 0 })).toEqual([680, 336]);
    expect(landOf('12,40;x,3; 7,8 ;99999,1;')).toEqual([[12, 40], [7, 8]]);
    expect(landOf('<html>')).toEqual([]);
  });
  it('steps two pins of one place apart, and keeps them inside', () => {
    const [a, b] = apart([[5, 5], [5, 5]], 20, 400, 300);
    expect(Math.hypot(a![0] - b![0], a![1] - b![1])).toBeGreaterThan(8);
    for (const [x, y] of apart(Array.from({ length: 12 }, () => [399, 299] as const), 20, 400, 300)) expect(x <= 388 && y <= 288 && x >= 12 && y >= 12).toBe(true);
  });
});

describe('a film', () => {
  it('gives each sentence the second of its recording, or the length of its words without one', () => {
    expect(sentencesOf({ text: 'One. Two two. Three!', marks: [0.5, 2, 4], dur: 9 }).map((one) => one.at)).toEqual([0.5, 2, 4]);
    expect(sentencesOf({ text: 'Aaaa. Bbbb.', marks: [1], dur: 11 })).toEqual([{ at: 0, text: 'Aaaa.' }, { at: 6, text: 'Bbbb.' }]);
    expect(sentencesOf({ text: 'No end', marks: [], dur: 3 })).toEqual([{ at: 0, text: 'No end' }]);
  });
  it('writes a length in minutes, and makes a link of a web address only', () => {
    expect([clock(0), clock(59.6), clock(108.2)]).toEqual(['0:00', '0:59', '1:48']);
    expect([webOf('https://a.example/b'), webOf('javascript:alert(1)'), webOf(' https://a.example'), webOf('')]).toEqual(['https://a.example/b', '', '', '']);
  });
});
