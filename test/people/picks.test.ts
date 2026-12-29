// follows: proof
import { describe, expect, it } from 'vitest';
import type { Addressee } from '../../workers/bbs/src/shapes/base';
import { itemOf, matches, Picks } from '../../workers/bbs/app/people/picks';

const person = (id: string, name = id): Addressee => ({ kind: 'person', id, name }), conf: Addressee = { kind: 'conference', id: 'c-1', name: 'Harbour Watch' };
const shown = (...all: readonly Addressee[]): ReadonlyMap<string, Addressee> => new Map(all.map((one) => [itemOf(one), one]));

describe('the names of the Directory window', () => {
  it('a conference is found by parts of its words, in any order and without accents', () => {
    expect(['', 'har', 'WAT har', 'hârbour', 'watch h'].map((q) => matches('Harbour Watch', q))).toEqual([true, true, true, true, true]);
    expect(['arbour', 'har x', '--', 'harbourwatch'].map((q) => matches('Harbour Watch', q))).toEqual([false, false, false, false]);
  });
  it('a name picked in one search stays picked through the next ones, and each one is there once', () => {
    const picks = new Picks(), mara = person('p-1', 'Mara Chen'), jon = person('p-2', 'Jon Bell');
    picks.chose([itemOf(mara)], shown(mara), 'mara');
    picks.chose([itemOf(jon)], shown(jon), 'jon');
    picks.chose([itemOf(conf)], shown(conf), 'watch');
    expect(picks.list.map((one) => one.name)).toEqual(['Mara Chen', 'Jon Bell', 'Harbour Watch']);
    expect([picks.hidden(new Set(shown(conf).keys())), picks.hidden(new Set(shown(mara, jon, conf).keys()))]).toEqual([true, false]);
    picks.chose([itemOf(jon)], shown(mara, jon), '');
    expect(picks.list.map((one) => one.name).sort()).toEqual(['Harbour Watch', 'Jon Bell']);
    picks.remove(itemOf(jon));
    expect([picks.size, picks.has(itemOf(jon)), picks.has(itemOf(conf))]).toEqual([1, false, true]);
  });
  it('one click takes the place of the one before in the same search, and leaves a name of an earlier search', () => {
    const picks = new Picks(), [mara, jon, lea] = [person('p-1', 'Mara'), person('p-2', 'Jon'), person('p-3', 'Lea')], names = () => picks.list.map((one) => one.name);
    picks.chose([itemOf(mara)], shown(mara, jon, lea), '');
    picks.chose([itemOf(jon)], shown(mara, jon, lea), '');
    expect(names()).toEqual(['Jon']);
    // The list of before is still there while the next one is on its way.
    picks.chose([itemOf(lea)], shown(mara, jon, lea), 'lea');
    expect(names()).toEqual(['Jon', 'Lea']);
    picks.chose([itemOf(lea)], shown(jon, lea), 'l');
    expect(names()).toEqual(['Lea']);
  });
});
