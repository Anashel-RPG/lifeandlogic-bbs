// follows: proof
import { describe, expect, it } from 'vitest';
import { search } from '../../tools/practice/search.mjs';
import { pack, unpack } from '../../tools/practice/wire.mjs';

describe('the search of a text in every store', () => {
  const object = { worker: 'w', class: 'Box', id: 'i', name: 'b-1', tables: { notes: [{ n: 1, words: 'nothing' }] }, entries: {}, alarm: null },
    dump = (more: object, files: object[] = []) => ({ objects: [{ ...object, ...more }], files });
  it.each([
    ['a row', dump({ tables: { notes: [{ n: 1, words: 'the Zébra' }] } })], ['the name of an object', dump({ name: 'zebra' })], ['an entry', dump({ entries: { a: { deep: ['zebra'] } } })],
    ['the name of a field', dump({ entries: { a: { zebra: 1 } } })],
      ['bytes', dump({ tables: { t: [{ b: new TextEncoder().encode('a zebra').buffer }] } })],
    ['a file', dump({}, [{ bucket: 'B', key: 'k', bytes: new TextEncoder().encode('zebra') }])], ['the name of a file', dump({}, [{ bucket: 'B', key: 'zebra.txt', bytes: null }])],
  ])('finds it in %s', (_, given) => { expect(search(given as never, 'zebra')).toHaveLength(1); });
  it('finds a person who stays only in the name of an entry', () => { expect(search(dump({ entries: { 'to:zebra': 1 } }) as never, 'zebra')).toHaveLength(1); });
  it('says nothing when it is nowhere, and refuses an empty text', () => {
    expect(search(dump({}) as never, 'zebra')).toEqual([]);
    expect(() => search(dump({}) as never, '')).toThrow();
  });
});

describe('what travels between the test and the hand', () => {
  it.each([[undefined], [null], [12n], [new Date(5)], [NaN], [new Map([['a', new Set([1])]])], [{ a: [undefined, 'x'], $practice: 'not a mark' }]])('comes back as it was: %s',
    (value) => { expect(unpack(pack(value))).toEqual(value); });
  it('bytes come back as bytes', () => { expect([...new Uint8Array(unpack(pack(new Uint8Array([0, 255, 7]))) as ArrayBuffer)]).toEqual([0, 255, 7]); });
});
