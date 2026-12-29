// follows: proof, rule
// Where a link to the BBS of a member leads, and which conferences a person finds on the page.
import { beforeEach, describe, expect, it } from 'vitest';
import '../kit/screen';
import { isInside, placeOf } from '../../workers/bbs/app/kit/homes';
import { inOrder } from '../../workers/bbs/app/home/community';
import { conferences, desk, hello, homes, inHome, tree, type Known } from '../../workers/bbs/app/kit/store';
import { addressOf, opensAt } from '../../workers/bbs/app/shell/rules';
import type { Branch } from '../../workers/bbs/src/shapes/conf';
import type { Hello } from '../../workers/bbs/src/shapes/sign';
import type { DeskView } from '../../workers/bbs/src/shapes/desk';
import type { Entry } from '../../workers/bbs/src/shapes/home';

const branch = (id: string, entry?: Entry): Branch => ({ id, name: id, parent: null, about: '', icon: 'board', kind: entry ? 'home' : 'talk', open: true, last: 3, at: 0, order: 1,
  ...(entry && { home: { entry, theme: 'reader', art: 'icon', by: { id: null, name: 'Jon Bell' } } }) });
const isIn = (...ids: string[]): void => { desk.set({ seats: [], marks: [], shortcuts: [], homes: ids.map((id) => ({ id, runs: false })) } as unknown as DeskView); };
beforeEach(() => { tree.set({ v: 1, rooms: [], conferences: [branch('c-news'), branch('c-open', 'open'), branch('c-ask', 'ask')] }); isIn(); });

describe('a link to a BBS', () => {
  it('leads to its splash each time, as a call to it', () => {
    expect(placeOf('conf', { id: 'c-open' })).toEqual(['home', { id: 'c-open' }]);
    expect(placeOf('home', { id: 'c-open' })).toEqual(['home', { id: 'c-open' }]);
    expect(placeOf('home', { id: 'c-open', in: '1' })).toEqual(['home', { id: 'c-open', in: '1' }]);
  });
  it('leaves a conference, a folder and every other window as they are', () => {
    for (const [kind, given] of [['conf', { id: 'c-news' }], ['home', { id: 'c-ask', folder: 'f-radios' }], ['person', { id: 'c-ask' }]] as const) expect(placeOf(kind, given)).toEqual([kind, given]);
    expect([isInside({ id: 'x' }), isInside({ id: 'x', in: '1' }), isInside({ id: 'x', folder: 'f-a' })]).toEqual([false, true, true]);
  });
  it('finds it by its name, asks a visitor to sign in, and opens the boards for a name of nobody', () => {
    const here = (id: string | null): void => { hello.set({ me: id && { id, standing: 'member' } } as unknown as Hello); };
    here(null); expect(placeOf('home', { name: 'c-ask' })).toEqual(['home', { name: 'c-ask' }]);
    here('p-1'); for (const name of ['C-Ask', 'cask']) expect(placeOf('home', { name })).toEqual(['home', { id: 'c-ask' }]);
    expect(placeOf('home', { name: 'nobody' })).toEqual(['board', {}]); here(null);
  });
  it('is the address of a conference, and comes back to the same place', () => {
    expect(addressOf('home', { id: 'c-ask', in: '1' })).toBe('/c/c-ask');
    expect(opensAt('/c/c-ask', '')).toEqual({ kind: 'conf', given: { id: 'c-ask' } });
    expect(addressOf('home', { id: 'c-ask', folder: 'f-a', in: '1' })).toContain('folder=f-a');
  });
});
describe('Community', () => {
  it('lists the newest first, or the fullest, the latest message or the names, and a tie goes by the names', () => {
    const one = (name: string, made: number | undefined, members: number | undefined, at: number): Known => {
      const b = branch(name, 'open'); return { ...b, at, home: { ...b.home!, ...(made !== undefined && { made }), ...(members !== undefined && { members }) } } as Known; };
    const all = [one('Bay', 1, 9, 5), one('Ash', 3, 2, 5), one('Cove', 2, 40, 8), one('Old', undefined, undefined, 0)], names = (by: string): string => inOrder(all, by).map((c) => c.name).join(' ');
    expect(['made', 'members', 'at', 'name'].map(names)).toEqual(['Ash Cove Bay Old', 'Cove Bay Ash Old', 'Cove Ash Bay Old', 'Ash Bay Cove Old']);
  });
});
describe('what the page lists', () => {
  it('a BBS that asks first is a card, and a conference like the others for somebody who is in it', () => {
    expect([conferences().map((c) => c.id), homes().map((c) => c.id)]).toEqual([['c-news', 'c-open'], ['c-open', 'c-ask']]);
    isIn('c-ask');
    expect(conferences().map((c) => c.id)).toEqual(['c-news', 'c-open', 'c-ask']);
    expect([inHome('c-ask')?.runs, inHome('c-open')]).toEqual([false, undefined]);
  });
});
